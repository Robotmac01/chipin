import { useSyncExternalStore } from 'react';
import { openSoon } from './soon.ts';
import type { Row } from './history.ts';
import type { Api, Bill } from './types.ts';

/** Your own numbers, opened with your wallet. Held in memory only, so closing the tab covers them again. */
interface Vault { account: string; balance: number; rows: Row[] }
let vault: Vault | null = null;
const listeners = new Set<() => void>();
const put = (v: Vault | null) => { vault = v; listeners.forEach((l) => l()); };

export const closeVault = () => put(null);
export async function openVault(api: Api, bills: Bill[]) {
  await openSoon('vault', async () => {
    // The first one asks a wallet to sign. After that the rest open together.
    const balance = await api.balance();
    const rows = await Promise.all(bills.filter((b) => b.joined && b.status !== 'cancelled').map(async (bill): Promise<Row> => ({ ...(await api.mine(bill.id)), bill })));
    return { account: api.account, balance, rows };
  }, put);
}
export function useVault(account: string) {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => vault);
  return v?.account === account ? v : null;
}
