import type { EIP1193Provider } from 'viem';

/** An account made by Chip In for someone without a wallet. The key is made on this device and stays in this browser. */
export interface Pass { key: `0x${string}`; address: `0x${string}`; name: string; kept: boolean }
const PLACE = 'chipin-pass';
export function readPass(): Pass | null {
  try { const p = JSON.parse(localStorage.getItem(PLACE) ?? 'null') as Pass | null; return p && /^0x[0-9a-f]{64}$/i.test(p.key) && /^0x[0-9a-f]{40}$/i.test(p.address) ? p : null; } catch { return null; }
}
/** Unlike everything else we save, losing this would lose the account, so a failure has to be heard. */
export function writePass(p: Pass) {
  try { localStorage.setItem(PLACE, JSON.stringify(p)); } catch { throw new Error('This browser will not save an account. Turn off private browsing, or use a wallet.'); }
}
export const markKept = () => { const p = readPass(); if (p) writePass({ ...p, kept: true }); };
/** True while you are using a Chip In account rather than a wallet app. */
export const isGuest = (account?: string) => { const p = readPass(); if (!p) return false; if (account) return p.address.toLowerCase() === account.toLowerCase(); try { return localStorage.getItem('chipin-wallet') === 'pass'; } catch { return false; } };

const hex = (s: string) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join('');
/** Opens this account on another phone. Whoever holds the link holds the account. */
export const passLink = (p: Pass, origin = location.origin) => `${origin}/#account-${p.key.slice(2)}-${hex(p.name)}`;
export function parseLink(parts: string[]): { key: `0x${string}`; name: string } | null {
  if (parts[0] !== 'account' || !/^[0-9a-f]{64}$/i.test(parts[1] ?? '') || !/^([0-9a-f]{2}){0,96}$/i.test(parts[2] ?? '')) return null;
  const bytes = Uint8Array.from((parts[2] ?? '').match(/../g) ?? [], (h) => Number.parseInt(h, 16));
  return { key: `0x${parts[1].toLowerCase()}`, name: new TextDecoder().decode(bytes).trim().slice(0, 24) };
}

/** Answers like a wallet app, so the rest of Chip In does not need to know the difference. */
const provider = {
  on() {}, removeListener() {},
  async request({ method, params }: { method: string; params?: unknown }) {
    const p = readPass();
    if (method === 'eth_chainId') return '0x61';
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return p ? [p.address] : [];
    if (!p) throw new Error('This account is no longer in this browser.');
    return (await import('./sign.ts')).answer(p, method, (params ?? []) as unknown[]);
  },
};
export const passWallet = { id: 'pass', name: 'Chip In account', icon: '', provider: provider as unknown as EIP1193Provider };

/** Whether Chip In can cover network fees right now. Without that, a new account could not do anything. */
export async function feesCovered() {
  try { const r = await fetch('/gas', { signal: AbortSignal.timeout(8000) }); return r.ok && Boolean(((await r.json()) as { open?: boolean }).open); } catch { return false; }
}
