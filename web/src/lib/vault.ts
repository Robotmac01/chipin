import { useSyncExternalStore } from 'react';
import { openSoon } from './soon.ts';
import type { Row } from './history.ts';
import type { Api, Bill } from './types.ts';

/** Your own numbers. They stay covered until you ask. "part" means the balance is in and the bills are still opening. */
interface Vault { account: string; balance: number; rows: Row[]; least?: boolean; part?: boolean }
let vault: Vault | null = null;
const listeners = new Set<() => void>();
const put = (v: Vault | null) => { vault = v; listeners.forEach((l) => l()); };

export const closeVault = () => put(null);
export async function openVault(api: Api, bills: Bill[]) {
  const quick = await api.known().catch(() => undefined);
  if (quick) put({ account: api.account, balance: quick.cents, least: quick.least, rows: [], part: bills.some((b) => b.joined && b.status !== 'cancelled') });
  const full = openSoon('vault', async () => {
    // The first one asks a wallet to sign. After that the rest open together.
    const balance = await api.balance();
    const rows = await Promise.all(bills.filter((b) => b.joined && b.status !== 'cancelled').map(async (bill): Promise<Row> => ({ ...(await api.mine(bill.id)), bill })));
    return { account: api.account, balance, rows };
  }, put);
  // What this device knows is already on screen, so a slow answer is not a problem worth showing.
  if (quick) await full.catch(() => {}); else await full;
}
export function useVault(account: string) {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => vault);
  return v?.account === account ? v : null;
}
