/** Decryption requests carry the real time. A fast run leaves the test chain a moment behind it, so mine a block first. */
export function inStep<C extends { fhevm: { helpers: object }; networkHelpers: { mine(): Promise<void> } }>(chain: C): C {
  const helpers = new Proxy(chain.fhevm.helpers, {
    get(target, name) {
      const value = Reflect.get(target, name) as unknown;
      if (typeof value !== 'function') return value;
      const call = value.bind(target) as (...args: unknown[]) => Promise<unknown>;
      return String(name).startsWith('decrypt') ? async (...args: unknown[]) => { await chain.networkHelpers.mine(); return call(...args); } : call;
    },
  });
  const fhevm = new Proxy(chain.fhevm, { get: (target, name) => { if (name === 'helpers') return helpers; const v = Reflect.get(target, name) as unknown; return typeof v === 'function' ? v.bind(target) : v; } });
  return { ...chain, fhevm };
}
