type Time = { latest(): Promise<number>; increaseTo(timestamp: number): Promise<void> };

/** Decryption requests carry the real time, but the test chain moves one second per block. On a slow computer it falls behind, so bring it level first. */
export function inStep<C extends { fhevm: { helpers: object }; networkHelpers: { time: Time; mine(): Promise<void> } }>(chain: C): C {
  const { time, mine } = { time: chain.networkHelpers.time, mine: () => chain.networkHelpers.mine() };
  const level = async () => {
    const soon = Math.floor(Date.now() / 1000) + 30;
    if ((await time.latest()) < soon) await time.increaseTo(soon);
    else await mine();
  };
  const helpers = new Proxy(chain.fhevm.helpers, {
    get(target, name) {
      const value = Reflect.get(target, name) as unknown;
      if (typeof value !== 'function') return value;
      const call = value.bind(target) as (...args: unknown[]) => Promise<unknown>;
      return String(name).startsWith('decrypt') ? async (...args: unknown[]) => { await level(); return call(...args); } : call;
    },
  });
  const fhevm = new Proxy(chain.fhevm, { get: (target, name) => { if (name === 'helpers') return helpers; const v = Reflect.get(target, name) as unknown; return typeof v === 'function' ? v.bind(target) : v; } });
  return { ...chain, fhevm };
}
