import { isGuest } from './pass.ts';

/** The answer if it comes in time, otherwise undefined. Opening a private amount can be slow, and nobody should be stuck behind it. */
export async function soon<T>(task: Promise<T>, ms = isGuest() ? 12_000 : 45_000): Promise<T | undefined> {
  let timer = 0;
  const late = new Promise<undefined>((done) => { timer = setTimeout(done, ms) as unknown as number; });
  const slow = task.catch((e: { code?: unknown }) => { if (/RELAYER|DECRYPT|CIPHERTEXT/.test(String(e?.code ?? ''))) return undefined; throw e; });
  try { return await Promise.race([slow, late]); } finally { clearTimeout(timer); slow.catch(() => {}); }
}
