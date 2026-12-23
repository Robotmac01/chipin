import { type Hex, createWalletClient, hexToBigInt, http } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { network, reader } from './live.ts';
import { type Pass, readPass, writePass } from './pass.ts';
import { RPC } from './wallet.ts';

export function makePass(name: string, key: Hex = generatePrivateKey(), kept = false): Pass {
  const p = { key, address: privateKeyToAccount(key).address, name: name.trim().slice(0, 24), kept };
  writePass(p);
  return p;
}
export const addressOf = (key: Hex) => privateKeyToAccount(key).address;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Asks Chip In to cover the network fee, then waits until it has arrived. */
export async function cover(address: Hex, atLeast = 1n) {
  if ((await reader.getBalance({ address })) >= atLeast) return;
  const r = await fetch('/gas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address }) }).catch(() => null);
  if (!r?.ok) throw new Error(r?.status === 429 ? 'FeeLimitReached' : 'FeeHelpBusy');
  for (let i = 0; i < 25; i++) { if ((await reader.getBalance({ address })) >= atLeast) return; await sleep(1000); }
  throw new Error('FeeHelpBusy');
}

/** The few wallet requests the app makes, answered with the key in this browser. */
export async function answer(p: Pass, method: string, params: unknown[]): Promise<unknown> {
  const account = privateKeyToAccount(p.key);
  if (method === 'personal_sign') return account.signMessage({ message: { raw: params[0] as Hex } });
  if (method === 'eth_signTypedData_v4') return account.signTypedData(typeof params[1] === 'string' ? JSON.parse(params[1]) : params[1]);
  if (method === 'eth_sendTransaction') {
    const t = params[0] as { to: Hex; data?: Hex; gas?: Hex; value?: Hex };
    const [price, gas] = await Promise.all([reader.getGasPrice(), t.gas ? hexToBigInt(t.gas) : reader.estimateGas({ account: p.address, to: t.to, data: t.data })]);
    const value = t.value ? hexToBigInt(t.value) : 0n;
    await cover(p.address, gas * price + value);
    return createWalletClient({ account, chain: network, transport: http(RPC) }).sendTransaction({ to: t.to, data: t.data, gas, value, gasPrice: price });
  }
  if (method.startsWith('wallet_')) return null;
  return reader.request({ method, params } as never);
}
export const current = readPass;
