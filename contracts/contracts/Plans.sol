// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, euint8, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title Plans
/// @notice Finds the best option a whole group can afford, without anyone saying their budget.
/// @dev The options and their prices are public and sorted by price. Each person seals the most they can
///      spend. The contract takes the lowest budget while it is encrypted, counts how many prices it covers,
///      and makes only that count public. Budgets are never opened, and each plan can be asked once, so
///      nobody can narrow a budget down by asking again.
///
///      It holds no money and has no owner, no upgrade path and no fee.
contract Plans is ZamaMultiChainConfig, EIP712 {
    /// @dev With two people, each could read the other's answer from the result.
    uint8 public constant MIN_PEOPLE = 3;
    uint8 public constant MAX_PEOPLE = 10;
    uint8 public constant MIN_OPTIONS = 2;
    uint8 public constant MAX_OPTIONS = 4;
    uint32 public constant MAX_PRICE = 100_000_00;
    uint32 public constant MIN_WINDOW = 10 minutes;
    uint32 public constant MAX_WINDOW = 30 days;

    bytes32 private constant INVITE_TYPEHASH = keccak256("Invite(uint256 planId,address guest)");

    enum Status {
        Open,
        Checking,
        Decided,
        Cancelled
    }

    struct Plan {
        string title;
        address organiser;
        address inviteKey;
        Status status;
        uint8 pick;
        uint64 deadline;
        euint8 result;
        string[] names;
        uint32[] prices;
    }

    uint256 public planCount;

    mapping(uint256 id => Plan) private _plans;
    mapping(uint256 id => address[]) private _roster;
    mapping(uint256 id => mapping(address => bool)) private _joined;
    mapping(uint256 id => mapping(address => euint32)) private _budgets;
    mapping(address => uint256[]) private _plansOf;
    mapping(uint256 id => mapping(address => bool)) private _listed;

    event PlanCreated(uint256 indexed id, address indexed organiser);
    event Answered(uint256 indexed id, address indexed person);
    event Asked(uint256 indexed id);
    event Decided(uint256 indexed id, uint8 pick);
    event PlanCancelled(uint256 indexed id);

    error InvalidSettings();
    error InvalidInvite();
    error NotOrganiser();
    error WrongStatus();
    error PlanFull();
    error TooFewPeople();
    error StillOpen();
    error DeadlinePassed();

    constructor() EIP712("ChipInPlans", "1") {}

    /// @param names What each option is called. Public.
    /// @param prices Cents for one person, from lowest to highest. Public.
    /// @param inviteKey Address of a one-time key. Its private key travels in the invite link.
    function createPlan(
        string calldata title,
        string[] calldata names,
        uint32[] calldata prices,
        address inviteKey,
        uint32 window
    ) external returns (uint256 id) {
        uint256 count = names.length;
        if (
            !_fits(title, 60) ||
            count < MIN_OPTIONS ||
            count > MAX_OPTIONS ||
            prices.length != count ||
            prices[0] == 0 ||
            prices[count - 1] > MAX_PRICE ||
            inviteKey == address(0) ||
            window < MIN_WINDOW ||
            window > MAX_WINDOW
        ) revert InvalidSettings();
        for (uint256 i; i < count; ++i) {
            if (!_fits(names[i], 40) || (i > 0 && prices[i] <= prices[i - 1])) revert InvalidSettings();
        }

        id = ++planCount;
        Plan storage p = _plans[id];
        p.title = title;
        p.organiser = msg.sender;
        p.inviteKey = inviteKey;
        p.deadline = uint64(block.timestamp) + window;
        p.names = names;
        p.prices = prices;
        _list(id, msg.sender);
        emit PlanCreated(id, msg.sender);
    }

    /// @notice Seal the most you can spend. Call again to change it, until the group asks.
    /// @param invite Signature by the invite key over this plan and the caller. Not needed once joined.
    function answer(uint256 id, externalEuint32 encBudget, bytes calldata inputProof, bytes calldata invite) external {
        Plan storage p = _plans[id];
        if (p.organiser == address(0) || p.status != Status.Open) revert WrongStatus();
        if (block.timestamp >= p.deadline) revert DeadlinePassed();
        if (!_joined[id][msg.sender]) {
            if (_roster[id].length == MAX_PEOPLE) revert PlanFull();
            bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(INVITE_TYPEHASH, id, msg.sender)));
            (address signer, ECDSA.RecoverError err, ) = ECDSA.tryRecover(digest, invite);
            if (err != ECDSA.RecoverError.NoError || signer != p.inviteKey) revert InvalidInvite();
            _joined[id][msg.sender] = true;
            _roster[id].push(msg.sender);
            _list(id, msg.sender);
        }
        euint32 budget = FHE.fromExternal(encBudget, inputProof);
        _budgets[id][msg.sender] = budget;
        FHE.allowThis(budget);
        FHE.allow(budget, msg.sender);
        emit Answered(id, msg.sender);
    }

    /// @notice Work out the best option everyone can afford. Only the option becomes public.
    function ask(uint256 id) external {
        Plan storage p = _plans[id];
        if (p.organiser == address(0) || p.status != Status.Open) revert WrongStatus();
        address[] storage people = _roster[id];
        if (people.length < MIN_PEOPLE) revert TooFewPeople();
        if (msg.sender != p.organiser && block.timestamp < p.deadline) revert StillOpen();
        p.status = Status.Checking;

        euint32 lowest = _budgets[id][people[0]];
        for (uint256 i = 1; i < people.length; ++i) lowest = FHE.min(lowest, _budgets[id][people[i]]);
        // Prices only go up, so the number covered is also the place of the best option.
        euint8 covered = FHE.asEuint8(FHE.ge(lowest, p.prices[0]));
        for (uint256 i = 1; i < p.prices.length; ++i) {
            covered = FHE.add(covered, FHE.asEuint8(FHE.ge(lowest, p.prices[i])));
        }
        p.result = covered;
        FHE.allowThis(covered);
        FHE.makePubliclyDecryptable(covered);
        emit Asked(id);
    }

    /// @notice Record the answer with proof from Zama's key network. Zero means no option suits everyone.
    function confirm(uint256 id, uint8 pick, bytes calldata decryptionProof) external {
        Plan storage p = _plans[id];
        if (p.organiser == address(0) || p.status != Status.Checking) revert WrongStatus();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(p.result);
        FHE.checkSignatures(handles, abi.encode(pick), decryptionProof);
        p.pick = pick;
        p.status = Status.Decided;
        emit Decided(id, pick);
    }

    function cancel(uint256 id) external {
        Plan storage p = _plans[id];
        if (msg.sender != p.organiser) revert NotOrganiser();
        if (p.status != Status.Open) revert WrongStatus();
        p.status = Status.Cancelled;
        emit PlanCancelled(id);
    }

    function _fits(string calldata text, uint256 most) private pure returns (bool) {
        uint256 length = bytes(text).length;
        return length > 0 && length <= most;
    }

    function _list(uint256 id, address who) private {
        if (_listed[id][who]) return;
        _listed[id][who] = true;
        _plansOf[who].push(id);
    }

    // Views

    struct PlanView {
        string title;
        address organiser;
        Status status;
        uint8 pick;
        uint64 deadline;
        euint8 result;
        string[] names;
        uint32[] prices;
        address[] people;
    }

    function getPlan(uint256 id) external view returns (PlanView memory) {
        Plan storage p = _plans[id];
        return PlanView(p.title, p.organiser, p.status, p.pick, p.deadline, p.result, p.names, p.prices, _roster[id]);
    }

    /// @notice Encrypted handle of one budget. Only the person who sealed it can decrypt it.
    function budgetOf(uint256 id, address who) external view returns (euint32) {
        return _budgets[id][who];
    }

    function plansOf(address who) external view returns (uint256[] memory) {
        return _plansOf[who];
    }
}
