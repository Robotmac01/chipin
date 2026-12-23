// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @dev Local tests only. The live app uses Zama's cUSDCMock on BNB Smart Chain testnet.
contract TestConfidentialUSD is ZamaMultiChainConfig, ERC7984 {
    constructor() ERC7984("Test Confidential USD", "tcUSD", "") {}

    function mint(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
