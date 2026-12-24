import type { Hex } from 'viem';

export type Sealed = readonly [Hex, Hex];
/** Starts sealing an amount while it is still being typed, so pressing the button is quick. One at a time, and each seal is used once. */
export function sealer(seal: (contract: string, value: number) => Promise<Sealed>) {
  let want: { contract: string; value: number } | undefined, done: { key: string; task: Promise<Sealed> } | undefined, busy = false;
  const keyOf = (contract: string, value: number) => `${contract}/${value}`;
  function start() {
    if (busy || !want) return;
    const { contract, value } = want, key = keyOf(contract, value);
    if (done?.key === key) return;
    busy = true;
    const task = seal(contract, value);
    done = { key, task };
    task.catch(() => { if (done?.task === task) done = undefined; if (want && keyOf(want.contract, want.value) === key) want = undefined; }).finally(() => { busy = false; start(); });
  }
  return {
    ahead(contract: string, value: number) { want = { contract, value }; start(); },
    async take(contract: string, value: number): Promise<Sealed> {
      want = undefined;
      if (done?.key === keyOf(contract, value)) { const { task } = done; done = undefined; try { return await task; } catch { /* Seal it again below. */ } }
      return seal(contract, value);
    },
  };
}
