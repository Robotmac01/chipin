import { useSyncExternalStore } from 'react';
import type { Row } from './history.ts';
import type { Api, Bill } from './types.ts';

/** Your own numbers, opened with your wallet. Held in memory only, so closing the tab covers them again. */
interface Vault { account: string; balance: number; rows: Row[] }
let vault: Vault | null = null;
const listeners = new Set<() => void>();
const put = (v: Vault | null) => { vault = v; listeners.forEach((l) => l()); };

export const closeVault = () => put(null);
export async function openVault(api: Api, bills: Bill[]) {
  const rows: Row[] = [];
  for (const bill of bills.filter((b) => b.joined && b.status !== 'cancelled')) rows.push({ ...(await api.mine(bill.id)), bill });
  put({ account: api.account, balance: await api.balance(), rows });
}
export function useVault(account: string) {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => vault);
  return v?.account === account ? v : null;
}
