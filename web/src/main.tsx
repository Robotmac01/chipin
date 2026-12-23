import '@fontsource-variable/schibsted-grotesk';
import { type ReactNode, StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { CHIPIN, PLANS, POTS } from './gen/contract.ts';
import { acceptFromHash } from './lib/invites.ts';
import { parseLink } from './lib/pass.ts';
import { StoreProvider, useStore } from './lib/store.tsx';
import { Home } from './pages/Home.tsx';
import { Welcome } from './pages/Welcome.tsx';
import './styles.css';
import { Page } from './ui/Frame.tsx';
import { livePresses } from './ui/press.ts';
import { Shell } from './ui/Shell.tsx';
import './controls.css';

const legal = () => import('./pages/Legal.tsx');
const BillPage = lazy(() => import('./pages/BillPage.tsx').then((m) => ({ default: m.BillPage })));
const Bills = lazy(() => import('./pages/Bills.tsx').then((m) => ({ default: m.Bills })));
const Overview = lazy(() => import('./pages/Overview.tsx').then((m) => ({ default: m.Overview })));
const People = lazy(() => import('./pages/People.tsx').then((m) => ({ default: m.People })));
const Activity = lazy(() => import('./pages/Activity.tsx').then((m) => ({ default: m.Activity })));
const Send = lazy(() => import('./pages/Send.tsx').then((m) => ({ default: m.Send })));
const pots = () => import('./pages/Pots.tsx');
const Pots = lazy(() => pots().then((m) => ({ default: m.Pots })));
const NewPot = lazy(() => pots().then((m) => ({ default: m.NewPot })));
const PotPage = lazy(() => pots().then((m) => ({ default: m.PotPage })));
const plans = () => import('./pages/Plans.tsx');
const Plans = lazy(() => plans().then((m) => ({ default: m.Plans })));
const NewPlan = lazy(() => plans().then((m) => ({ default: m.NewPlan })));
const PlanPage = lazy(() => plans().then((m) => ({ default: m.PlanPage })));
const Me = lazy(() => import('./pages/Me.tsx').then((m) => ({ default: m.Me })));
const Settings = lazy(() => import('./pages/Settings.tsx').then((m) => ({ default: m.Settings })));
const Proof = lazy(() => import('./pages/Proof.tsx').then((m) => ({ default: m.Proof })));
const New = lazy(() => import('./pages/New.tsx').then((m) => ({ default: m.New })));
const Check = lazy(() => import('./pages/Check.tsx').then((m) => ({ default: m.Check })));
const NotFound = lazy(() => legal().then((m) => ({ default: m.NotFound })));
const Account = lazy(() => import('./pages/Account.tsx').then((m) => ({ default: m.Account })));
const INFO = {
  help: lazy(() => legal().then((m) => ({ default: m.Help }))), security: lazy(() => legal().then((m) => ({ default: m.Security }))), privacy: lazy(() => legal().then((m) => ({ default: m.Privacy }))),
  cookies: lazy(() => legal().then((m) => ({ default: m.Cookies }))), terms: lazy(() => legal().then((m) => ({ default: m.Terms }))), accessibility: lazy(() => legal().then((m) => ({ default: m.Accessibility }))),
};
// Fetch the other pages while the visitor reads, so every tap opens at once. A weak line is left alone.
const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string; downlink?: number } }).connection;
if (!line || (!line.saveData && line.effectiveType === '4g' && (line.downlink ?? 9) > 1)) addEventListener('load', () => setTimeout(() => { void legal(); void import('./pages/Overview.tsx'); void import('./pages/New.tsx'); void import('./pages/BillPage.tsx'); }, 2500));

const TITLES: Record<string, string> = { app: 'Overview', bills: 'Your bills', send: 'Send or request', pots: 'Pots', newpot: 'Start a pot', pot: 'Pot', plans: 'Plans', newplan: 'Find a place', plan: 'Plan', me: 'You', account: 'Open your account', people: 'People', activity: 'History', proof: 'Proof', settings: 'Settings', new: 'Start a bill', bill: 'Bill', help: 'Help', check: 'Connection check', security: 'Security', privacy: 'Privacy policy', cookies: 'Cookie policy', terms: 'Terms of use', accessibility: 'Accessibility', lost: 'Page not found' };

let opened: { key: `0x${string}`; name: string } | null = null;
function readRoute(): string[] {
  if (location.pathname !== '/' && location.pathname !== '/index.html') return ['lost'];
  const parts = location.hash.slice(1).split('-');
  if (parts[0] === 'account') {
    // The link is a key, so it leaves the address bar and the history at once.
    const link = parseLink(parts);
    if (link) { opened = link; history.replaceState(null, '', '#account'); }
    return ['account'];
  }
  if (parts[0] === 'start') return ['app'];
  if (parts[0] === 'gift') { const id = acceptFromHash(POTS.toLowerCase(), parts, 'pot'); return id ? ['pot', String(id)] : ['lost']; }
  if (parts[0] === 'pick') { const id = acceptFromHash(PLANS.toLowerCase(), parts, 'plan'); return id ? ['plan', String(id)] : ['lost']; }
  if (parts[0] !== 'join') return parts;
  const id = acceptFromHash(CHIPIN.toLowerCase(), parts);
  return id ? ['bill', String(id)] : ['lost'];
}

function App() {
  const { api, site, clearError } = useStore();
  const open = api && site === 'on';
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const go = () => {
      const show = () => { flushSync(() => { clearError(); setRoute(readRoute()); }); if (location.hash !== '#how') scrollTo(0, 0); };
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(show);
      else show();
    };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, [clearError]);
  const [page, id] = route;
  useEffect(() => { document.title = TITLES[page] ? `${TITLES[page]} | Chip In` : 'Chip In: split the bill by what you can afford'; }, [page]);

  const Info = Object.hasOwn(INFO, page) ? INFO[page as keyof typeof INFO] : null;
  const name = page || 'home';
  useEffect(() => { if (page === 'how') document.getElementById('how')?.scrollIntoView(); }, [page]);
  if (name === 'account') return <Page page={name} photo quiet><Account link={opened} /></Page>;
  if (name === 'home' || name === 'how') return <Page page={name} photo footer><Home /></Page>;
  if (Info) return <Page page={name} footer><Info /></Page>;
  const inside: Record<string, () => ReactNode> = {
    app: () => <Overview />, bills: () => <Bills />, people: () => <People />, activity: () => <Activity />, settings: () => <Settings />, send: () => <Send key={route.join()} to={id} cents={route[2]} note={route[3]} />,
    pots: () => <Pots />, newpot: () => <NewPot />, pot: () => <PotPage key={id} id={Number(id)} />, me: () => <Me />,
    plans: () => <Plans />, newplan: () => <NewPlan />, plan: () => <PlanPage key={id} id={Number(id)} />,
    new: () => <New key={id} occasion={id} />, bill: () => <BillPage key={id} id={Number(id)} />, proof: () => <Proof key={id} id={Number(id) || undefined} />, check: () => <Check />,
  };
  const View = Object.hasOwn(inside, name) ? inside[name] : null;
  if (View && open) return <Shell page={name} id={id}>{View()}</Shell>;
  // Anyone can check the proof and the connection. Everything else in the app needs a wallet.
  if (View && (name === 'proof' || name === 'check')) return <Page page={name} footer={name === 'proof'}>{View()}</Page>;
  if (View) return <Page page={name} photo quiet><Welcome bill={name === 'bill' ? Number(id) : undefined} /></Page>;
  return <Page page={name} photo><NotFound /></Page>;
}

livePresses();
const root = document.getElementById('root')!, app = <StrictMode><StoreProvider><Suspense fallback={null}><App /></Suspense></StoreProvider></StrictMode>;
// The home page arrives as finished HTML and is taken over as it stands. Every other page starts empty.
if (root.firstElementChild && location.pathname === '/' && ['', '#home'].includes(location.hash)) hydrateRoot(root, app);
else { root.replaceChildren(); createRoot(root).render(app); }
document.documentElement.classList.remove('inside');
document.getElementById('wait')?.remove();
