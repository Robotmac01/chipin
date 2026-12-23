// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, ebool, euint8, euint32, euint64, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title ChipIn
/// @notice Splits a bill by what each person can afford, without revealing anyone's limit.
/// @dev Each person locks an encrypted limit. The contract finds the level L such that the sum of
///      min(limit, L) equals the total, using only encrypted values. People below L pay their full
///      limit, everyone else pays L, and the rest of each limit is returned. Amounts are held in
///      cents (euint32) and moved in token units (euint64, 6 decimals).
///
///      The contract has no owner, no upgrade path and no fee. Money can only go to the payee
///      chosen at creation or back to the person who locked it.
contract ChipIn is ZamaMultiChainConfig, ReentrancyGuardTransient, EIP712 {
    uint8 public constant MIN_PEOPLE = 3;
    uint8 public constant MAX_PEOPLE = 6;
    /// @dev Every failed check reveals one bit about the sum of limits, so checks are capped.
    uint8 public constant MAX_CHECKS = 3;
    uint32 public constant MAX_TOTAL = 100_000_00;
    uint32 public constant MIN_WINDOW = 10 minutes;
    uint32 public constant MAX_WINDOW = 30 days;
    uint32 public constant RESCUE_DELAY = 3 days;
    uint64 private constant UNITS_PER_CENT = 10_000;

    bytes32 private constant INVITE_TYPEHASH = keccak256("Invite(uint256 billId,address guest)");

    enum Status {
        Open,
        Checking,
        Paying,
        Paid,
        Cancelled
    }

    struct Bill {
        string title;
        address organiser;
        address payee;
        address inviteKey;
        Status status;
        uint8 checks;
        uint8 returned;
        bool payeePaid;
        uint32 window;
        uint64 deadline;
        euint32 total;
        ebool covered;
    }

    struct Person {
        bool joined;
        bool returned;
        euint32 limit;
        euint32 share;
    }

    IERC7984 public immutable token;
    uint256 public billCount;

    mapping(uint256 id => Bill) private _bills;
    mapping(uint256 id => address[]) private _roster;
    mapping(uint256 id => mapping(address => Person)) private _people;
    mapping(address => uint256[]) private _billsOf;
    mapping(uint256 id => mapping(address => bool)) private _listed;

    event BillCreated(uint256 indexed id, address indexed organiser, address indexed payee);
    event ChippedIn(uint256 indexed id, address indexed person);
    event Left(uint256 indexed id, address indexed person);
    event CheckStarted(uint256 indexed id, uint8 check);
    event NotEnoughYet(uint256 indexed id);
    event Covered(uint256 indexed id);
    event BillPaid(uint256 indexed id);
    event BillCancelled(uint256 indexed id);

    error InvalidSettings();
    error InvalidInvite();
    error NotOrganiser();
    error NotJoined();
    error WrongStatus();
    error BillFull();
    error TooFewPeople();
    error StillOpen();
    error DeadlinePassed();
    error NoChecksLeft();
    error TooEarly();

    constructor(IERC7984 token_) EIP712("ChipIn", "1") {
        if (address(token_) == address(0)) revert InvalidSettings();
        token = token_;
    }

    // Open

    /// @param payee Who receives the total. Cannot be changed later.
    /// @param inviteKey Address of a one-time key. Its private key travels in the invite link.
    /// @param window Seconds people have to chip in.
    function createBill(
        string calldata title,
        address payee,
        address inviteKey,
        uint32 window,
        externalEuint32 encTotal,
        bytes calldata inputProof
    ) external returns (uint256 id) {
        uint256 length = bytes(title).length;
        if (
            length == 0 ||
            length > 60 ||
            payee == address(0) ||
            payee == address(this) ||
            inviteKey == address(0) ||
            window < MIN_WINDOW ||
            window > MAX_WINDOW
        ) revert InvalidSettings();

        id = ++billCount;
        Bill storage b = _bills[id];
        b.title = title;
        b.organiser = msg.sender;
        b.payee = payee;
        b.inviteKey = inviteKey;
        b.window = window;
        b.deadline = uint64(block.timestamp) + window;
        b.total = FHE.min(FHE.fromExternal(encTotal, inputProof), MAX_TOTAL);
        FHE.allowThis(b.total);
        FHE.allow(b.total, msg.sender);
        _list(id, msg.sender);
        emit BillCreated(id, msg.sender, payee);
    }

    /// @notice Lock a secret limit. Call again to add to it.
    /// @dev The full limit is held until the bill is paid, so nobody can promise money they do not
    ///      have. If the balance is too low, nothing moves and the limit does not change.
    /// @param invite Signature by the invite key over this bill and the caller. A copied
    ///      signature is useless to anyone else. Not needed once joined.
    function chipIn(uint256 id, externalEuint32 encAmount, bytes calldata inputProof, bytes calldata invite)
        external
        nonReentrant
    {
        Bill storage b = _bills[id];
        if (b.organiser == address(0) || b.status != Status.Open) revert WrongStatus();
        if (block.timestamp >= b.deadline) revert DeadlinePassed();

        Person storage p = _people[id][msg.sender];
        euint32 held;
        if (p.joined) {
            held = p.limit;
        } else {
            if (_roster[id].length == MAX_PEOPLE) revert BillFull();
            _checkInvite(id, b.inviteKey, invite);
            p.joined = true;
            _roster[id].push(msg.sender);
            _list(id, msg.sender);
            FHE.allow(b.total, msg.sender);
            held = FHE.asEuint32(0);
        }

        // Nobody needs to lock more than the whole bill.
        euint32 amount = FHE.min(FHE.fromExternal(encAmount, inputProof), FHE.sub(b.total, held));
        euint64 units = FHE.mul(FHE.asEuint64(amount), UNITS_PER_CENT);
        FHE.allowTransient(units, address(token));
        euint64 received = token.confidentialTransferFrom(msg.sender, address(this), units);
        euint32 credited = FHE.select(FHE.eq(received, units), amount, FHE.asEuint32(0));

        p.limit = FHE.add(held, credited);
        FHE.allowThis(p.limit);
        FHE.allow(p.limit, msg.sender);
        emit ChippedIn(id, msg.sender);
    }

    /// @notice Leave and take everything back. Always possible before a check, and after cancelling.
    function leave(uint256 id) external nonReentrant {
        Bill storage b = _bills[id];
        if (b.status != Status.Open && b.status != Status.Cancelled) revert WrongStatus();
        Person storage p = _people[id][msg.sender];
        if (!p.joined) revert NotJoined();

        euint32 refund = p.limit;
        delete _people[id][msg.sender];
        _removeFromRoster(id, msg.sender);
        _send(msg.sender, refund);
        emit Left(id, msg.sender);
    }

    function cancel(uint256 id) external nonReentrant {
        Bill storage b = _bills[id];
        if (msg.sender != b.organiser) revert NotOrganiser();
        if (b.status != Status.Open && b.status != Status.Checking) revert WrongStatus();
        b.status = Status.Cancelled;
        emit BillCancelled(id);
    }

    /// @notice Unlock everyone's money if a bill is left unfinished. Anyone can call this.
    /// @dev Covers an absent organiser, a decryption outage and a payee who cannot receive.
    function rescue(uint256 id) external nonReentrant {
        Bill storage b = _bills[id];
        bool unfinished = b.status == Status.Open ||
            b.status == Status.Checking ||
            (b.status == Status.Paying && !b.payeePaid);
        if (b.organiser == address(0) || !unfinished) revert WrongStatus();
        if (block.timestamp < b.deadline + RESCUE_DELAY) revert TooEarly();
        b.status = Status.Cancelled;
        emit BillCancelled(id);
    }

    // Split

    /// @notice Close the bill and work out the split, still encrypted.
    /// @dev The organiser can do this at any time. Anyone can once the deadline passes, so an
    ///      absent organiser cannot stall it and a stranger cannot waste checks early. Only one answer becomes public: whether the limits cover the total.
    function checkBill(uint256 id) external nonReentrant {
        Bill storage b = _bills[id];
        if (b.organiser == address(0) || b.status != Status.Open) revert WrongStatus();
        uint256 n = _roster[id].length;
        if (n < MIN_PEOPLE) revert TooFewPeople();
        if (msg.sender != b.organiser && block.timestamp < b.deadline) revert StillOpen();
        if (b.checks == MAX_CHECKS) revert NoChecksLeft();

        b.status = Status.Checking;
        b.checks++;
        _split(id, b, n);
        FHE.allowThis(b.covered);
        FHE.makePubliclyDecryptable(b.covered);
        emit CheckStarted(id, b.checks);
    }

    /// @notice Record the answer with proof from Zama's key network.
    /// @dev A false answer reopens the bill so people can add more.
    function confirm(uint256 id, bool covered, bytes calldata decryptionProof) external nonReentrant {
        Bill storage b = _bills[id];
        if (b.organiser == address(0) || b.status != Status.Checking) revert WrongStatus();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(b.covered);
        FHE.checkSignatures(handles, abi.encode(covered), decryptionProof);

        if (covered) {
            b.status = Status.Paying;
            address[] storage roster = _roster[id];
            for (uint256 i; i < roster.length; ++i) {
                FHE.allow(_people[id][roster[i]].share, roster[i]);
            }
            emit Covered(id);
        } else {
            b.status = Status.Open;
            b.deadline = uint64(block.timestamp) + b.window;
            emit NotEnoughYet(id);
        }
    }

    /// @notice Pay the payee, then return what is left of each person's limit. Anyone can call this.
    /// @param people Who to refund in this call. Refunds are independent, so one person who cannot
    ///      receive never blocks another, and a heavier token can be paid out in smaller batches.
    function payOut(uint256 id, address[] calldata people) external nonReentrant {
        Bill storage b = _bills[id];
        if (b.status != Status.Paying) revert WrongStatus();

        if (!b.payeePaid) {
            b.payeePaid = true;
            _send(b.payee, b.total);
        }
        for (uint256 i; i < people.length; ++i) {
            Person storage p = _people[id][people[i]];
            if (!p.joined) revert NotJoined();
            if (p.returned) continue;
            p.returned = true;
            b.returned++;
            _send(people[i], FHE.sub(p.limit, p.share));
        }
        if (b.returned == _roster[id].length) {
            b.status = Status.Paid;
            emit BillPaid(id);
        }
    }

    // Internals

    /// @dev Exact split in one pass. Person i pays their full limit when the group collects no more
    ///      than the total at level limit[i]. The rest share what remains, and leftover cents go
    ///      to the first of them.
    function _split(uint256 id, Bill storage b, uint256 n) private {
        euint32[] memory limit = new euint32[](n);
        euint32[] memory atLevel = new euint32[](n);
        for (uint256 i; i < n; ++i) {
            limit[i] = _people[id][_roster[id][i]].limit;
            atLevel[i] = limit[i];
        }
        for (uint256 i; i < n; ++i) {
            for (uint256 j = i + 1; j < n; ++j) {
                euint32 low = FHE.min(limit[i], limit[j]);
                atLevel[i] = FHE.add(atLevel[i], low);
                atLevel[j] = FHE.add(atLevel[j], low);
            }
        }

        euint32 none = FHE.asEuint32(0);
        euint32 sum = none;
        euint32 fixedPart = none;
        euint8 sharers = FHE.asEuint8(0);
        ebool[] memory full = new ebool[](n);
        for (uint256 i; i < n; ++i) {
            full[i] = FHE.le(atLevel[i], b.total);
            sum = FHE.add(sum, limit[i]);
            fixedPart = FHE.add(fixedPart, FHE.select(full[i], limit[i], none));
            sharers = FHE.add(sharers, FHE.select(full[i], FHE.asEuint8(0), FHE.asEuint8(1)));
        }
        b.covered = FHE.ge(sum, b.total);

        // The number of sharers is encrypted, so divide by every possible count and pick one.
        // When the total is not covered this wraps, but those shares are never used or shown.
        euint32 rest = FHE.sub(b.total, fixedPart);
        euint32 level = rest;
        euint32 used = rest;
        for (uint256 k = 2; k <= n; ++k) {
            euint32 part = FHE.div(rest, uint32(k));
            ebool isCount = FHE.eq(sharers, uint8(k));
            level = FHE.select(isCount, part, level);
            used = FHE.select(isCount, FHE.mul(part, uint32(k)), used);
        }
        euint8 spare = FHE.asEuint8(FHE.sub(rest, used));

        euint8 rank = FHE.asEuint8(0);
        for (uint256 i; i < n; ++i) {
            euint32 cent = FHE.asEuint32(FHE.lt(rank, spare));
            euint32 share = FHE.select(full[i], limit[i], FHE.add(level, cent));
            if (i + 1 < n) rank = FHE.add(rank, FHE.select(full[i], FHE.asEuint8(0), FHE.asEuint8(1)));
            _people[id][_roster[id][i]].share = share;
            FHE.allowThis(share);
        }
    }

    function _send(address to, euint32 cents) private {
        euint64 units = FHE.mul(FHE.asEuint64(cents), UNITS_PER_CENT);
        FHE.allowTransient(units, address(token));
        token.confidentialTransfer(to, units);
    }

    function _checkInvite(uint256 id, address inviteKey, bytes calldata invite) private view {
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(INVITE_TYPEHASH, id, msg.sender)));
        (address signer, ECDSA.RecoverError err, ) = ECDSA.tryRecover(digest, invite);
        if (err != ECDSA.RecoverError.NoError || signer != inviteKey) revert InvalidInvite();
    }

    function _list(uint256 id, address who) private {
        if (_listed[id][who]) return;
        _listed[id][who] = true;
        _billsOf[who].push(id);
    }

    function _removeFromRoster(uint256 id, address who) private {
        address[] storage roster = _roster[id];
        uint256 n = roster.length;
        for (uint256 i; i < n; ++i) {
            if (roster[i] == who) {
                roster[i] = roster[n - 1];
                roster.pop();
                return;
            }
        }
    }

    // Views

    struct BillView {
        string title;
        address organiser;
        address payee;
        Status status;
        uint8 checks;
        uint8 returned;
        bool payeePaid;
        uint32 window;
        uint64 deadline;
        euint32 total;
        ebool covered;
        address[] people;
    }

    function getBill(uint256 id) external view returns (BillView memory) {
        Bill storage b = _bills[id];
        return BillView(
            b.title, b.organiser, b.payee, b.status, b.checks, b.returned, b.payeePaid, b.window, b.deadline, b.total, b.covered, _roster[id]
        );
    }

    /// @notice Encrypted handles for one person. Only that person can decrypt them.
    function getPerson(uint256 id, address who) external view returns (Person memory) {
        return _people[id][who];
    }

    function billsOf(address who) external view returns (uint256[] memory) {
        return _billsOf[who];
    }
}
