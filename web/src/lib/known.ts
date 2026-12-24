import { isGuest } from './pass.ts';

/**
 * Amounts this device already knows, each filed under the sealed value it belongs to. A sealed value never changes its
 * meaning, so a match is always right, and a new one on chain simply has no match. This saves waiting for Zama.
 * A Chip In account keeps them in this browser. With a wallet they go when the tab closes.
 */
export interface Known { cents: number; least?: boolean }
type Shelf = Pick<Storage, 'getItem' | 'setItem'>;
const PLACE = 'chipin-known';
export const ZERO = `0x${'0'.repeat(64)}`;
const shelf = (): Shelf | null => { try { return isGuest() ? localStorage : sessionStorage; } catch { return null; } };
const all = (s: Shelf | null): [string, number, 0 | 1][] => { try { const v = JSON.parse(s?.getItem(PLACE) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

export function recall(sealed: string, s = shelf()): Known | undefined {
  if (sealed === ZERO) return { cents: 0 };
  const hit = all(s).find(([k]) => k === sealed.toLowerCase());
  return hit && Number.isSafeInteger(hit[1]) && hit[1] >= 0 ? { cents: hit[1], ...(hit[2] ? { least: true } : {}) } : undefined;
}
export function know(sealed: string, { cents, least }: Known, s = shelf()) {
  if (sealed === ZERO || !Number.isSafeInteger(cents) || cents < 0) return;
  const key = sealed.toLowerCase();
  try { s?.setItem(PLACE, JSON.stringify([[key, cents, least ? 1 : 0], ...all(s).filter(([k]) => k !== key)].slice(0, 200))); } catch { /* Storage blocked. */ }
}
/** What a balance becomes after money moves. With no starting point, money in still gives a floor. "loose" means the amount taken could be smaller. */
export function after(before: Known | undefined, change: number, loose = false): Known | undefined {
  if (!before) return change > 0 ? { cents: change, least: true } : undefined;
  const cents = before.cents + change;
  return cents < 0 ? undefined : { cents, ...(before.least || loose ? { least: true } : {}) };
}
/** Whether an amount is covered, if this device can tell. */
export const covers = (k: Known | undefined, cents: number) => (!k ? undefined : k.cents >= cents ? true : k.least ? undefined : false);
