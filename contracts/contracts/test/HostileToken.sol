// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {TestConfidentialUSD} from "./TestConfidentialUSD.sol";

/// @dev Local tests only. Refuses transfers to blocked accounts and can call back mid-transfer.
contract HostileToken is TestConfidentialUSD {
    mapping(address => bool) public blocked;
    address public target;
    bytes public payload;
    bool public reentryFailed;

    function setBlocked(address who, bool value) external {
        blocked[who] = value;
    }

    function setReentry(address target_, bytes calldata payload_) external {
        target = target_;
        payload = payload_;
    }

    function _update(address from, address to, euint64 amount) internal override returns (euint64) {
        require(!blocked[to], "blocked");
        if (target != address(0) && from == target) {
            (bool ok, ) = target.call(payload);
            reentryFailed = !ok;
        }
        return super._update(from, to, amount);
    }
}
