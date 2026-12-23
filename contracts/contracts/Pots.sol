// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, ebool, euint32, euint64, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title Pots
/// @notice Collects money for a gift or a cause, without revealing who gave what.
/// @dev Gifts are added up while encrypted. A pot with a goal makes one bit public: reached or not.
///      A pot without a goal pays out whatever is in it when the organiser closes it. Only the person
///      being paid learns the sum, and only once it is theirs.
///
///      The contract has no owner, no upgrade path and no fee. Money can only go to the payee chosen
///      at creation or back to the person who gave it.
contract Pots is ZamaMultiChainConfig, ReentrancyGuardTransient, EIP712 {
    /// @dev With two people, the one who is paid could work out the other's gift.
    uint8 public constant MIN_PEOPLE = 3;
    uint8 public constant MAX_PEOPLE = 30;
    uint8 public constant MAX_CHECKS = 3;
    uint32 public constant MAX_GIFT = 100_000_00;
    uint32 public constant MIN_WINDOW = 10 minutes;
    uint32 public constant MAX_WINDOW = 90 days;
    uint32 public constant RESCUE_DELAY = 3 days;
    uint64 private constant UNITS_PER_CENT = 10_000;

    bytes32 private constant INVITE_TYPEHASH = keccak256("Invite(uint256 potId,address guest)");

    enum Status {
        Open,
        Checking,
        Reached,
        Paid,
        Cancelled
    }

    struct Pot {
        string title;
        address organiser;
        address payee;
        address inviteKey;
        Status status;
        uint8 checks;
        uint32 window;
        uint32 goal;
        uint64 deadline;
        euint32 sum;
        ebool reached;
    }

    IERC7984 public immutable token;
    uint256 public potCount;

    mapping(uint256 id => Pot) private _pots;
    mapping(uint256 id => address[]) private _roster;
    /// @dev Position in the roster plus one. Zero means not in the pot.
    mapping(uint256 id => mapping(address => uint256)) private _place;
    mapping(uint256 id => mapping(address => euint32)) private _gifts;
    mapping(address => uint256[]) private _potsOf;
    mapping(uint256 id => mapping(address => bool)) private _listed;

    event PotCreated(uint256 indexed id, address indexed organiser, address indexed payee);
    event Gave(uint256 indexed id, address indexed person);
    event TookBack(uint256 indexed id, address indexed person);
    event CheckStarted(uint256 indexed id, uint8 check);
    event NotReachedYet(uint256 indexed id);
    event GoalReached(uint256 indexed id);
    event PotPaid(uint256 indexed id);
    event PotCancelled(uint256 indexed id);

    error InvalidSettings();
    error InvalidInvite();
    error NotOrganiser();
    error NotJoined();
    error WrongStatus();
    error PotFull();
    error TooFewPeople();
    error StillOpen();
    error DeadlinePassed();
    error NoChecksLeft();
    error TooEarly();

    constructor(IERC7984 token_) EIP712("ChipInPots", "1") {
        if (address(token_) == address(0)) revert InvalidSettings();
        token = token_;
    }

    /// @param goal Cents, public. Zero means the pot pays out whatever it holds.
    /// @param inviteKey Address of a one-time key. Its private key travels in the invite link.
    function createPot(string calldata title, address payee, address inviteKey, uint32 window, uint32 goal)
        external
        returns (uint256 id)
    {
        uint256 length = bytes(title).length;
        if (
            length == 0 ||
            length > 60 ||
            payee == address(0) ||
            payee == address(this) ||
            inviteKey == address(0) ||
            window < MIN_WINDOW ||
            window > MAX_WINDOW ||
            goal > MAX_GIFT
        ) revert InvalidSettings();

        id = ++potCount;
        Pot storage p = _pots[id];
        p.title = title;
        p.organiser = msg.sender;
        p.payee = payee;
        p.inviteKey = inviteKey;
        p.window = window;
        p.goal = goal;
        p.deadline = uint64(block.timestamp) + window;
        p.sum = FHE.asEuint32(0);
        FHE.allowThis(p.sum);
        _list(id, msg.sender);
        emit PotCreated(id, msg.sender, payee);
    }

    /// @notice Give a secret amount. Call again to give more.
    /// @param invite Signature by the invite key over this pot and the caller. Not needed once joined.
    function give(uint256 id, externalEuint32 encAmount, bytes calldata inputProof, bytes calldata invite)
        external
        nonReentrant
    {
        Pot storage p = _pots[id];
        if (p.organiser == address(0) || p.status != Status.Open) revert WrongStatus();
        if (block.timestamp >= p.deadline) revert DeadlinePassed();

        euint32 held;
        if (_place[id][msg.sender] != 0) {
            held = _gifts[id][msg.sender];
        } else {
            if (_roster[id].length == MAX_PEOPLE) revert PotFull();
            _checkInvite(id, p.inviteKey, invite);
            _roster[id].push(msg.sender);
            _place[id][msg.sender] = _roster[id].length;
            _list(id, msg.sender);
            held = FHE.asEuint32(0);
        }

        // Thirty gifts at the cap stay below the largest euint32, so the sum cannot wrap.
        euint32 amount = FHE.min(FHE.fromExternal(encAmount, inputProof), FHE.sub(MAX_GIFT, held));
        euint64 units = FHE.mul(FHE.asEuint64(amount), UNITS_PER_CENT);
        FHE.allowTransient(units, address(token));
        euint64 received = token.confidentialTransferFrom(msg.sender, address(this), units);
        euint32 credited = FHE.select(FHE.eq(received, units), amount, FHE.asEuint32(0));

        euint32 gift = FHE.add(held, credited);
        _gifts[id][msg.sender] = gift;
        FHE.allowThis(gift);
        FHE.allow(gift, msg.sender);
        p.sum = FHE.add(p.sum, credited);
        FHE.allowThis(p.sum);
        emit Gave(id, msg.sender);
    }

    /// @notice Take your whole gift back. Always possible before a check, and after cancelling.
    function takeBack(uint256 id) external nonReentrant {
        Pot storage p = _pots[id];
        if (p.status != Status.Open && p.status != Status.Cancelled) revert WrongStatus();
        uint256 place = _place[id][msg.sender];
        if (place == 0) revert NotJoined();

        euint32 gift = _gifts[id][msg.sender];
        _gifts[id][msg.sender] = euint32.wrap(0);
        delete _place[id][msg.sender];
        address[] storage roster = _roster[id];
        address last = roster[roster.length - 1];
        if (last != msg.sender) {
            roster[place - 1] = last;
            _place[id][last] = place;
        }
        roster.pop();
        p.sum = FHE.sub(p.sum, gift);
        FHE.allowThis(p.sum);
        _send(msg.sender, gift);
        emit TookBack(id, msg.sender);
    }

    /// @notice Ask whether the goal is reached. Only yes or no becomes public.
    function check(uint256 id) external nonReentrant {
        Pot storage p = _ready(id);
        if (p.goal == 0) revert WrongStatus();
        if (p.checks == MAX_CHECKS) revert NoChecksLeft();
        p.status = Status.Checking;
        p.checks++;
        p.reached = FHE.ge(p.sum, p.goal);
        FHE.allowThis(p.reached);
        FHE.makePubliclyDecryptable(p.reached);
        emit CheckStarted(id, p.checks);
    }

    /// @notice Record the answer with proof from Zama's key network. No reopens the pot.
    function confirm(uint256 id, bool reached, bytes calldata decryptionProof) external nonReentrant {
        Pot storage p = _pots[id];
        if (p.organiser == address(0) || p.status != Status.Checking) revert WrongStatus();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(p.reached);
        FHE.checkSignatures(handles, abi.encode(reached), decryptionProof);
        if (reached) {
            p.status = Status.Reached;
            emit GoalReached(id);
        } else {
            p.status = Status.Open;
            p.deadline = uint64(block.timestamp) + p.window;
            emit NotReachedYet(id);
        }
    }

    /// @notice Pay the pot out. A pot with a goal needs a proven yes first.
    function payOut(uint256 id) external nonReentrant {
        Pot storage p = _pots[id];
        if (p.status != Status.Reached) {
            p = _ready(id);
            if (p.goal != 0) revert WrongStatus();
        }
        p.status = Status.Paid;
        FHE.allow(p.sum, p.payee);
        _send(p.payee, p.sum);
        emit PotPaid(id);
    }

    function cancel(uint256 id) external nonReentrant {
        Pot storage p = _pots[id];
        if (msg.sender != p.organiser) revert NotOrganiser();
        if (p.status != Status.Open && p.status != Status.Checking) revert WrongStatus();
        p.status = Status.Cancelled;
        emit PotCancelled(id);
    }

    /// @notice Unlock everyone's money if a pot is left unfinished. Anyone can call this.
    function rescue(uint256 id) external nonReentrant {
        Pot storage p = _pots[id];
        if (p.organiser == address(0) || p.status == Status.Paid || p.status == Status.Cancelled) revert WrongStatus();
        if (block.timestamp < p.deadline + RESCUE_DELAY) revert TooEarly();
        p.status = Status.Cancelled;
        emit PotCancelled(id);
    }

    // Internals

    /// @dev Open, with enough people, and called by the organiser or after the deadline.
    function _ready(uint256 id) private view returns (Pot storage p) {
        p = _pots[id];
        if (p.organiser == address(0) || p.status != Status.Open) revert WrongStatus();
        if (_roster[id].length < MIN_PEOPLE) revert TooFewPeople();
        if (msg.sender != p.organiser && block.timestamp < p.deadline) revert StillOpen();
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
        _potsOf[who].push(id);
    }

    // Views

    struct PotView {
        string title;
        address organiser;
        address payee;
        Status status;
        uint8 checks;
        uint32 goal;
        uint64 deadline;
        euint32 sum;
        ebool reached;
        address[] people;
    }

    function getPot(uint256 id) external view returns (PotView memory) {
        Pot storage p = _pots[id];
        return PotView(p.title, p.organiser, p.payee, p.status, p.checks, p.goal, p.deadline, p.sum, p.reached, _roster[id]);
    }

    /// @notice Encrypted handle of one gift. Only the giver can decrypt it.
    function giftOf(uint256 id, address who) external view returns (euint32) {
        return _gifts[id][who];
    }

    function potsOf(address who) external view returns (uint256[] memory) {
        return _potsOf[who];
    }
}
