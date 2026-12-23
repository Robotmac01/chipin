// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, euint128, externalEuint128} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface IChipIn {
    struct BillView {
        string title;
        address organiser;
        address payee;
        uint8 status;
        uint8 checks;
        uint8 returned;
        bool payeePaid;
        uint32 window;
        uint64 deadline;
        bytes32 total;
        bytes32 covered;
        address[] people;
    }

    function getBill(uint256 id) external view returns (BillView memory);
}

/// @title Faces
/// @notice A name and photo that only people on your bills can open.
/// @dev The photo is sealed on the owner's device with a random AES key. The sealed bytes are public
///      and useless without the key. The key is stored as an encrypted number, and Zama's access list
///      decides who may open it. No server holds the photo or the key.
///
///      The contract has no owner and no upgrade path, and it never touches money.
contract Faces is ZamaMultiChainConfig {
    uint256 public constant MAX_SIZE = 8_000;
    uint256 public constant MAX_BILLS = 10;

    struct Face {
        address data;
        uint64 savedAt;
        euint128 key;
    }

    IChipIn public immutable chip;
    mapping(address => Face) private _faces;

    event FaceSaved(address indexed who);
    event FaceRemoved(address indexed who);
    event Introduced(uint256 indexed billId, address indexed by);

    error InvalidFace();
    error NotOnBill();
    error StoreFailed();

    constructor(IChipIn chip_) {
        if (address(chip_) == address(0)) revert InvalidFace();
        chip = chip_;
    }

    /// @notice Save your face, or replace it. A new photo always has a new key.
    /// @param sealedBytes The name and photo, sealed with the key.
    /// @param bills Bills you are on. People on them can open your face at once.
    function save(bytes calldata sealedBytes, externalEuint128 encKey, bytes calldata inputProof, uint256[] calldata bills)
        external
    {
        if (sealedBytes.length < 29 || sealedBytes.length > MAX_SIZE || bills.length > MAX_BILLS) revert InvalidFace();
        euint128 key = FHE.fromExternal(encKey, inputProof);
        FHE.allowThis(key);
        FHE.allow(key, msg.sender);
        _faces[msg.sender] = Face(_store(sealedBytes), uint64(block.timestamp), key);

        for (uint256 i; i < bills.length; ++i) {
            address[] memory table = _table(bills[i]);
            if (!_has(table, msg.sender)) revert NotOnBill();
            _show(key, msg.sender, table);
        }
        emit FaceSaved(msg.sender);
    }

    /// @notice Let everyone on a bill see everyone else on it. One person does this for the whole table.
    /// @dev Only someone already on the bill can call it. Joining needs a personal invite, so a stranger
    ///      cannot put themselves at the table.
    function introduce(uint256 id) external {
        address[] memory table = _table(id);
        if (!_has(table, msg.sender)) revert NotOnBill();
        for (uint256 i; i < table.length; ++i) {
            Face storage f = _faces[table[i]];
            if (f.data != address(0)) _show(f.key, table[i], table);
        }
        emit Introduced(id, msg.sender);
    }

    /// @notice Take your face down. People who already opened it may have kept a copy.
    function remove() external {
        if (_faces[msg.sender].data == address(0)) revert InvalidFace();
        delete _faces[msg.sender];
        emit FaceRemoved(msg.sender);
    }

    // Views

    function getFaces(address[] calldata who) external view returns (Face[] memory list) {
        list = new Face[](who.length);
        for (uint256 i; i < who.length; ++i) list[i] = _faces[who[i]];
    }

    /// @notice The sealed bytes. Without the key they are noise.
    function sealedFace(address who) external view returns (bytes memory out) {
        address data = _faces[who].data;
        if (data == address(0)) return "";
        uint256 size = data.code.length - 1;
        out = new bytes(size);
        assembly ("memory-safe") {
            extcodecopy(data, add(out, 32), 1, size)
        }
    }

    // Internals

    function _show(euint128 key, address owner, address[] memory table) private {
        for (uint256 i; i < table.length; ++i) {
            if (table[i] != owner && !FHE.isAllowed(key, table[i])) FHE.allow(key, table[i]);
        }
    }

    /// @dev Everyone who has joined, plus the organiser if they have not.
    function _table(uint256 id) private view returns (address[] memory table) {
        IChipIn.BillView memory b = chip.getBill(id);
        if (b.organiser == address(0)) revert NotOnBill();
        if (_has(b.people, b.organiser)) return b.people;
        table = new address[](b.people.length + 1);
        for (uint256 i; i < b.people.length; ++i) table[i] = b.people[i];
        table[b.people.length] = b.organiser;
    }

    function _has(address[] memory list, address who) private pure returns (bool) {
        for (uint256 i; i < list.length; ++i) if (list[i] == who) return true;
        return false;
    }

    /// @dev Keeps the bytes as the code of an empty contract, which costs far less than storage slots.
    ///      The leading zero byte is STOP, so the code can never run.
    function _store(bytes calldata data) private returns (address at) {
        bytes memory code = abi.encodePacked(hex"61", uint16(data.length + 1), hex"80600a3d393df3", hex"00", data);
        assembly ("memory-safe") {
            at := create(0, add(code, 32), mload(code))
        }
        if (at == address(0)) revert StoreFailed();
    }
}
