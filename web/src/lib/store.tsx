import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CHIPIN } from '../gen/contract.ts';
import { noteSignIn } from './alerts.ts';
import { shorten } from './book.ts';
import { about, details } from './report.ts';
import type { Api } from './types.ts';
import { RPC, chosen, onNetwork, useWallets } from './wallet.ts';

type Site = 'checking' | 'off' | 'on' | 'offline';

interface Store {
  api: Api | null; site: Site; version: number; busy: string; step: string; error: string; report: string;
  connect(id?: string, quiet?: boolean): Promise<void>; giveUp(): void; disconnect(): void; check(): Promise<void>; clearError(): void;
  run<T>(label: string, task: (onStep: (text: string) => void) => Promise<T>): Promise<T | undefined>;
}
const Context = createContext<Store | null>(null);
const STAY_OUT = 'chipin-signed-out';
const note = (value: string | null) => { try { value ? localStorage.setItem(STAY_OUT, value) : localStorage.removeItem(STAY_OUT); } catch { /* Storage blocked. */ } };
const stayedOut = () => { try { return localStorage.getItem(STAY_OUT) !== null; } catch { return false; } };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [api, setApi] = useState<Api | null>(null);
  const [site, setSite] = useState<Site>('checking');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState('');
  const [step, setStep] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState('');
  const at = useRef('');
  const turn = useRef(0);
  const wallets = useWallets();
  useEffect(() => api?.subscribe(() => setVersion((v) => v + 1)), [api]);

  const run = useCallback(async function run<T>(label: string, task: (onStep: (text: string) => void) => Promise<T>) {
    // A wallet may never answer. Giving up starts a new turn, and late answers to an old one are ignored.
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    setBusy(label);
    setStep('');
    setError('');
    setReport('');
    at.current = '';
    try { const result = await task((text) => { if (current()) { at.current = text; setStep(text); } }); return current() ? result : undefined; } catch (e) { const text = (await import('./live.ts')).explain(e); if (current()) { setError(text); if (text.startsWith('You cancelled')) setTimeout(() => { if (current()) setError(''); }, 6000); else setReport(`${label}${at.current && `, ${at.current}`}\n${details(e)}\n${about()}`); } } finally { if (current()) { setBusy(''); setStep(''); } }
  }, []);
  const giveUp = useCallback(() => { turn.current++; setBusy(''); setStep(''); }, []);
  const check = useCallback(async () => {
    // A weak line often drops the first try.
    for (const pause of [800, 2000, 0]) {
      try {
        const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [CHIPIN, 'latest'] }) });
        const { result } = await r.json();
        if (typeof result === 'string') return setSite(result.length > 2 ? 'on' : 'off');
      } catch { /* Try again. */ }
      if (pause) await new Promise((next) => setTimeout(next, pause));
    }
    setSite('offline');
  }, []);
  const clearError = useCallback(() => setError(''), []);
  const connect = useCallback(async (id?: string, quiet = false) => {
    const live = await run('connect', async (onStep) => (await import('./live.ts')).connect(onStep, id));
    if (live) { setApi(live); note(null); if (!quiet) noteSignIn(live.account, `${chosen()?.name ?? 'Wallet'}, ${shorten(live.account)}`); }
  }, [run]);

  useEffect(() => { void check(); }, [check]);
  // Come straight back in if this wallet already trusts the site. Never open a wallet prompt nobody asked for.
  useEffect(() => {
    if (site !== 'on' || api || stayedOut()) return;
    const provider = chosen()?.provider;
    if (!provider) return;
    let live = true;
    Promise.all([provider.request({ method: 'eth_accounts' }), onNetwork(provider)]).then(([all, ready]) => { if (live && all.length && ready) void connect(undefined, true); }, () => {});
    return () => { live = false; };
  }, [site, api, wallets, connect]);

  const store = useMemo<Store>(() => ({
    api, site, version, busy, step, error, report, run, connect, giveUp, check, clearError, disconnect: () => { setApi(null); note('1'); },
  }), [api, site, version, busy, step, error, report, run, connect, giveUp, check, clearError]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

/** For pages that only show once a wallet is connected. */
export function useApp() {
  const store = useStore();
  if (!store.api) throw new Error('Connect a wallet first.');
  return { ...store, api: store.api };
}
