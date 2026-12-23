import { type Hex, createWalletClient, http, parseAbi } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { CHIPIN, chipInAbi } from '../gen/contract.ts';
import { USDC, fetchTools, network, openSdk, reader } from './live.ts';
import { RPC } from './wallet.ts';

/** Does the real work with a throwaway account and sends nothing, so it is free and needs no wallet. */
export function steps() {
  const account = privateKeyToAccount(generatePrivateKey());
  const sdk = openSdk(createWalletClient({ account, chain: network, transport: http(RPC) }));
  let sealed: readonly [Hex, Hex];
  return {
    sdk,
    list: [
      ['Network', async () => { if (!(await reader.getCode({ address: CHIPIN }))) throw new Error('Chip In is not switched on.'); }],
      ['Test dollars', async () => { await reader.simulateContract({ address: USDC, abi: parseAbi(['function mint(address to, uint256 amount)']), functionName: 'mint', args: [account.address, 1n], account: account.address }); }],
      ['Download', () => fetchTools(sdk)],
      ['Private encryption', async () => {
        const r = await sdk.encrypt({ values: [{ value: 2000n, type: 'euint32' }], contractAddress: CHIPIN, userAddress: account.address });
        sealed = [r.encryptedValues[0], r.inputProof];
      }],
      ['Creating a bill', async () => {
        const bill = { address: CHIPIN, abi: chipInAbi, functionName: 'createBill', args: ['Check', account.address, account.address, 3600, ...sealed], account: account.address } as never;
        await reader.simulateContract(bill);
        await reader.estimateContractGas(bill);
      }],
    ] as [string, () => Promise<void>][],
  };
}
