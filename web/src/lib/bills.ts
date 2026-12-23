import { useEffect, useState } from 'react';
import { useApp } from './store.tsx';
import type { Bill } from './types.ts';

let last: { account: string; bills: Bill[] } | null = null;
/** Your bills, kept between pages so moving around never shows an empty screen. */
export function useBills() {
  const { api, version } = useApp();
  const [bills, setBills] = useState<Bill[] | undefined>(() => (last?.account === api.account ? last.bills : undefined));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    api.list().then((list) => { last = { account: api.account, bills: list }; if (live) { setBills(list); setFailed(false); } }, () => live && setFailed(true));
    return () => { live = false; };
  }, [api, version]);
  return { bills, failed };
}
export function useNow(every = 1000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), every); return () => clearInterval(t); }, [every]);
  return now;
}
