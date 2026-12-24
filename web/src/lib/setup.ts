import { isAddressEqual, parseAbi, slice } from 'viem';
import { CREATOR, DATA } from '../gen/code.ts';
import { CHIPIN } from '../gen/contract.ts';
import { USDC, openWallet, reader } from './live.ts';

/** Practises both steps without sending anything. */
export async function rehearse(): Promise<{ app: boolean; money: boolean }> {
  const anyone = '0x1111111111111111111111111111111111111111';
  const [app, money] = await Promise.allSettled([
    reader.call({ to: CREATOR, data: DATA }).then(({ data }) => Boolean(data) && isAddressEqual(slice(data!, 0, 20), CHIPIN)),
    reader.simulateContract({ address: USDC, abi: parseAbi(['function mint(address to, uint256 amount)']), functionName: 'mint', args: [anyone, 1n], account: anyone }).then(() => true),
  ]);
  return { app: app.status === 'fulfilled' && app.value, money: money.status === 'fulfilled' };
}

const isOn = async () => Boolean(await reader.getCode({ address: CHIPIN }).catch(() => undefined));

export async function switchOn(onStep: (text: string) => void, id?: string) {
  const { wallet, me } = await openWallet(onStep, id);
  if (await isOn()) return;
  // An account made here has no test BNB of its own, and its first request to the fee wallet is enough for this.
  if (id === 'pass') await (await import('./sign.ts')).cover(me);
  onStep('Checking your test BNB');
  const [balance, price] = await Promise.all([reader.getBalance({ address: me }), reader.getGasPrice()]);
  if (balance === 0n) throw new Error('This wallet has no test BNB yet. Choose Get test BNB, then try again.');
  const gas = ((await reader.estimateGas({ account: me, to: CREATOR, data: DATA })) * 12n) / 10n;
  if (balance < gas * price) throw new Error('This wallet needs a little more test BNB. Choose Get test BNB, then try again.');
  onStep('Confirm in your wallet');
  let done = false;
  // Some wallets never report back after sending, so watch the network as well.
  const appears = (async () => { while (!done) { if (await isOn()) return; await new Promise((r) => setTimeout(r, 3000)); } })();
  const sent = (async () => {
    const hash = await wallet.sendTransaction({ to: CREATOR, data: DATA, gas });
    onStep('Waiting for the network');
    const receipt = await reader.waitForTransactionReceipt({ hash, timeout: 120_000 });
    if (receipt.status !== 'success' && !(await isOn())) throw new Error('The network turned this down. Nothing else was charged. Try again.');
  })();
  try { await Promise.race([sent, appears]); } finally { done = true; }
  sent.catch(() => {});
}
