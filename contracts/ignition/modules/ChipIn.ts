import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

// Zama's cUSDCMock on BNB Smart Chain testnet.
const CUSDC_MOCK = '0xbD875FBC6048461f703691793049Da082CeF9e78';

export default buildModule('ChipInModule', (m) => {
  const token = m.getParameter('token', CUSDC_MOCK);
  return { chipIn: m.contract('ChipIn', [token]) };
});
