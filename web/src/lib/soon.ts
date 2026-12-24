import { isGuest } from './pass.ts';

/** What people see while Zama's test network is behind. The part after the bar is the small print. */
export const OPENS_LATER = 'Zama is catching up|This opens by itself when it is ready.';
export const SAVED = 'Your progress is saved|Zama is catching up. Press Continue in a few minutes.';
const QUIET = 5 * 60_000;
let behindUntil = 0;
export const isBehind = () => Date.now() < behindUntil;
const notReady = (e: unknown) => /RELAYER|DECRYPT|CIPHERTEXT/.test(String((e as { code?: unknown })?.code ?? ''));
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The answer if it comes in time, otherwise undefined. Opening a private amount can be slow, and nobody should be stuck behind it. */
export async function soon<T>(task: Promise<T>, ms = isBehind() ? 1500 : isGuest() ? 8000 : 45_000): Promise<T | undefined> {
  let timer = 0;
  const late = new Promise<undefined>((done) => { timer = setTimeout(() => { behindUntil = Date.now() + QUIET; done(undefined); }, ms) as unknown as number; });
  const slow = task.then((v) => { behindUntil = 0; return v; }, (e: unknown) => { if (!notReady(e)) throw e; behindUntil = Date.now() + QUIET; return undefined; });
  slow.catch(() => {});
  try { return await Promise.race([slow, late]); } finally { clearTimeout(timer); }
}

const waiting = new Map<string, number>(), listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
export const watchWaiting = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const isWaiting = (key: string) => waiting.has(key);

/** Opens something private now if it can. If not, says so once and keeps trying quietly until it opens. */
export async function openSoon<T>(key: string, read: () => Promise<T>, show: (value: T) => void, { wait = isGuest() ? 15_000 : 45_000, pause = 20_000, tries = 40 } = {}) {
  const turn = (waiting.get(key) ?? 0) + 1, mine = () => waiting.get(key) === turn;
  const first = read(), value = await soon(first, wait);
  if (value !== undefined) { waiting.delete(key); tell(); return show(value); }
  waiting.set(key, turn);
  tell();
  void (async () => {
    let task: Promise<T> = first;
    for (let i = 0; i < tries && mine(); i++) {
      try { const late = await task; if (!mine()) return; waiting.delete(key); behindUntil = 0; tell(); return show(late); } catch (e) { if (!notReady(e)) break; }
      await nap(pause);
      if (!mine()) return;
      task = read();
    }
    if (mine()) { waiting.delete(key); tell(); }
  })();
  throw new Error(OPENS_LATER);
}
/** For a step that must have its answer before it can go on. Everything before it is already saved on chain. */
export async function needed<T>(task: Promise<T>): Promise<T> {
  const value = await soon(task, 60_000);
  if (value === undefined) throw new Error(SAVED);
  return value;
}
