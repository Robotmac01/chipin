import { type ReactNode, useEffect, useState } from 'react';
import { useStore } from '../lib/store.tsx';
import { CopyReport, Mark } from './Bits.tsx';
import { BnbChain, Zama } from './Logos.tsx';
import './frame.css';

const out = { target: '_blank', rel: 'noopener noreferrer' };

/** The website's own navigation. The app has a separate one in Shell.tsx. */
const LINKS = [['how', 'How it works'], ['proof', 'Proof'], ['security', 'Security'], ['help', 'Help']] as const;

function Header({ page, over }: { page: string; over: boolean }) {
  const { api } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const look = () => setScrolled(scrollY > 24);
    look();
    addEventListener('scroll', look, { passive: true });
    return () => removeEventListener('scroll', look);
  }, []);
  useEffect(() => setOpen(false), [page]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, []);
  const current = (to: string) => (to === page ? ('page' as const) : undefined);
  return (
    <header className={`bar ${over ? 'can-float' : ''} ${over && !scrolled && !open ? 'is-over' : ''}`}>
      <div className="wrap bar-in">
        <a className="brand" href="/#home"><Mark />Chip In</a>
        <nav className="links" aria-label="Main">{LINKS.map(([to, name]) => <a key={to} href={`/#${to}`} aria-current={current(to)}>{name}</a>)}</nav>
        <div className="bar-end">
          {!api && <a className="sign-in" href="/#app">Sign in</a>}
          <a className="btn btn-main btn-small" href={api ? '/#app' : '/#new'}>{api ? 'Open app' : 'Start a bill'}</a>
          <button type="button" className="menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}><span className="sr">Menu</span><i /><i /></button>
        </div>
      </div>
      {open && <nav id="menu" className="sheet" aria-label="Menu">{[['home', 'Home'], ...LINKS].map(([to, name]) => <a key={to} href={`/#${to}`} onClick={() => setOpen(false)} aria-current={current(to)}>{name}</a>)}<a className="btn btn-main" href={api ? '/#app' : '/#new'} onClick={() => setOpen(false)}>{api ? 'Open app' : 'Start a bill'}</a>{!api && <a href="/#app" onClick={() => setOpen(false)}>Sign in</a>}</nav>}
    </header>
  );
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-lead"><a className="brand" href="/#home"><Mark />Chip In</a><p>Runs on test money. Never send real funds.</p></div>
          <nav aria-label="Product"><h2>Product</h2><a href="/#new">Start a bill</a><a href="/#app">Open app</a><a href="/#proof">Proof</a><a href="/#help">Help</a><a href="/#security">Security</a></nav>
          <nav aria-label="Legal"><h2>Legal</h2><a href="/#privacy">Privacy</a><a href="/#cookies">Cookies</a><a href="/#terms">Terms</a><a href="/#accessibility">Accessibility</a></nav>
          <nav aria-label="Resources"><h2>Resources</h2><a href="https://www.bnbchain.org/en/testnet-faucet" {...out}>Get test BNB</a><a href="https://docs.zama.org/protocol" {...out}>Zama docs</a><a href="https://docs.bnbchain.org/" {...out}>BNB Chain docs</a></nav>
        </div>
        <div className="foot-end">
          <div className="foot-logos"><a href="https://www.bnbchain.org" aria-label="BNB Chain" {...out}><BnbChain /></a><a href="https://www.zama.org" aria-label="Zama" {...out}><Zama height={15} /></a></div>
          <p>Made by <a href="https://x.com/metaversemavin" {...out}>INDUSTRIALIST</a></p>
        </div>
      </div>
    </footer>
  );
}

export function Page({ children, page, photo = false, footer = false, quiet = false }: { children: ReactNode; page: string; photo?: boolean; footer?: boolean; quiet?: boolean }) {
  const { error, report, clearError } = useStore();
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <Header page={page} over={photo} />
      <main id="main" tabIndex={-1} className={photo ? '' : 'wrap page'}>{children}</main>
      {error && !quiet && <div className="toast" role="alert"><span>{error}</span><div>{report && <CopyReport key={report} report={report} />}<button type="button" onClick={clearError}>Close</button></div></div>}
      {footer && <Footer />}
    </>
  );
}
