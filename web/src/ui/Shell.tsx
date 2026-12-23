import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { nameOf, shorten } from '../lib/book.ts';
import { useApp } from '../lib/store.tsx';
import { CopyReport, Mark } from './Bits.tsx';
import { Face } from './Face.tsx';
import { News } from './News.tsx';
import { StartMenu } from './StartMenu.tsx';
import '../app.css';

export const Icon = ({ d, size = 20 }: { d: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const PLUS = 'M12 5v14M5 12h14';
const NAV: [string, string, string][] = [
  ['app', 'Overview', 'M4 11.500 12 5l8 6.500V19a1 1 0 0 1-1 1h-4.500v-5h-5v5H5a1 1 0 0 1-1-1z'],
  ['bills', 'Bills', 'M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9.500 8.500h5M9.500 12.500h5'],
  ['plans', 'Plans', 'M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM9.500 10l1.800 1.800 3.200-3.300'],
  ['pots', 'Pots', 'M5 10h14v7a3.500 3.500 0 0 1-3.500 3.500h-7A3.500 3.500 0 0 1 5 17zM3.500 10h17M9 6.500c0-1.500 1.300-1.500 1.300-3M13.700 6.500c0-1.500 1.300-1.500 1.300-3'],
  ['send', 'Send', 'M20 4 3.500 10.500l7 3 3 7zM10.500 13.500 20 4'],
  ['people', 'People', 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c.4-3.500 2.700-5.500 6-5.500s5.600 2 6 5.500M16 5a3.500 3.500 0 0 1 0 6.500M17.500 14.800c2 .7 3.200 2.500 3.500 5.200'],
  ['activity', 'History', 'M4.500 8.500A8.500 8.500 0 1 1 3.500 12M4 4v4.500h4.500M12 7.500V12l3 2'],
  ['proof', 'Proof', 'M12 3.500 5 6v5.500c0 4.300 2.900 7.700 7 9 4.100-1.300 7-4.700 7-9V6zM9 12l2.200 2.200L15.500 10'],
];
const SETTINGS: [string, string, string] = ['settings', 'Settings', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'];
const THEME = 'chipin-theme';
export function useTheme() {
  const [theme, set] = useState(() => { try { return localStorage.getItem(THEME) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  return [theme, (t: string) => { set(t); try { localStorage.setItem(THEME, t); } catch { /* Storage blocked. */ } dispatchEvent(new Event('chipin-theme')); }] as const;
}

/** The app once a wallet is connected. The landing pages have their own header and never share this one. */
export function Shell({ page, id, children }: { page: string; id?: string; children: ReactNode }) {
  const { api, disconnect, error, report, clearError } = useApp();
  const [theme, read] = useState(() => { try { return localStorage.getItem(THEME) ?? 'dark'; } catch { return 'dark'; } });
  useEffect(() => { const go = () => { try { read(localStorage.getItem(THEME) ?? 'dark'); } catch { /* Storage blocked. */ } }; addEventListener('chipin-theme', go); return () => removeEventListener('chipin-theme', go); }, []);
  useEffect(() => { document.documentElement.dataset.app = theme; return () => { delete document.documentElement.dataset.app; }; }, [theme]);
  const [menu, setMenu] = useState(false), closeMenu = useCallback(() => setMenu(false), []);
  const at = page === 'bill' || page === 'new' ? 'bills' : page === 'pot' || page === 'newpot' ? 'pots' : page === 'plan' || page === 'newplan' ? 'plans' : page;
  const item = ([to, name, d]: [string, string, string]) => <a key={to} href={`/#${to}`} aria-current={at === to ? 'page' : undefined} title={name}><Icon d={d} /><span>{name}</span></a>;
  const title = page === 'new' ? 'Start a bill' : page === 'bill' ? 'Bill' : page === 'pot' ? 'Pot' : page === 'newpot' ? 'Start a pot' : page === 'me' ? 'You' : page === 'plan' ? 'Plan' : page === 'newplan' ? 'Find a place' : [...NAV, SETTINGS].find(([k]) => k === page)?.[1] ?? '';
  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <aside className="rail" inert={menu}>
        <a className="brand" href="/#app"><Mark size={28} /><span>Chip In</span></a>
        <nav aria-label="App">{NAV.map(item)}</nav>
        <div className="rail-end">{item(SETTINGS)}
          <details className="me"><summary><Face address={api.account} you size={36} /><span><b>{nameOf(api.account) || shorten(api.account)}</b><small>BNB testnet</small></span></summary>
            <div><a href="/#me">Your photo</a><button type="button" onClick={() => navigator.clipboard?.writeText(api.account)}>Copy address</button><a href="/#home">Chip In website</a><button type="button" onClick={disconnect}>Disconnect</button></div></details>
        </div>
      </aside>
      <div className="app-body" inert={menu}>
        <header className="app-top">
          <div><h1>{title}</h1>{page === 'app' && <p>{new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</p>}</div>
          {page === 'bill' && <a className="pill" href={`/#proof-${id}`}>Public record</a>}
          {page === 'pots' && <a className="pill pill-main" href="/#newpot"><Icon d={PLUS} size={16} />Start a pot</a>}
          {page === 'plans' && <a className="pill pill-main" href="/#newplan"><Icon d={PLUS} size={16} />Find a place</a>}
          {!['plans', 'newplan', 'new', 'pots', 'newpot', 'send'].includes(page) && <button type="button" className="pill pill-main start-open" aria-expanded={menu} aria-controls="start-menu" onClick={() => setMenu(!menu)}><Icon d={PLUS} size={16} />Start</button>}
          <a className="top-face" href="/#me" aria-label="Your photo and name"><Face address={api.account} you size={36} /></a>
        </header>
        <main id="main" tabIndex={-1} className={`app-main at-${page}`}>{children}</main>
      </div>
      <StartMenu open={menu} close={closeMenu} />
      <nav className="tabs" aria-label="App">{[NAV[0], NAV[1]].map(item)}<button type="button" className="tab-new start-open" aria-label={menu ? 'Close' : 'Start something'} aria-expanded={menu} aria-controls="start-menu" onClick={() => setMenu(!menu)}><Icon d={PLUS} size={24} /></button>{[NAV[5], ['settings', 'More', SETTINGS[2]] as [string, string, string]].map(item)}</nav>
      <News />
      {error && <div className="toast" role="alert"><span>{error}</span><div>{report && <CopyReport key={report} report={report} />}<button type="button" onClick={clearError}>Close</button></div></div>}
    </div>
  );
}
export const Panel = ({ title, end, className = '', children }: { title: string; end?: ReactNode; className?: string; children: ReactNode }) => <section className={`panel-box ${className}`} aria-label={title}><header><h2>{title}</h2>{end}</header>{children}</section>;
