import { useEffect, useState } from 'react';
import { CHIPIN } from '../gen/contract.ts';
import { getInvite, linkFor } from '../lib/invites.ts';
import { useStore } from '../lib/store.tsx';
import { NETWORK, useWallets } from '../lib/wallet.ts';
import { Backdrop, Button, CopyReport, Tick } from '../ui/Bits.tsx';

const FAUCET = 'https://www.bnbchain.org/en/testnet-faucet';
const metamask = (hash = '') => `https://metamask.app.link/dapp/${location.host}/${hash}`;

function CopyButton({ text, label = 'Copy', kind }: { text: string; label?: string; kind?: 'glass' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt('Copy this', text); } };
  return kind ? <Button kind={kind} onClick={copy}>{copied ? 'Copied' : label}</Button> : <button type="button" onClick={copy}>{copied ? 'Copied' : label}</button>;
}

/** For wallets that will not add a network when a site asks. */
function NetworkDetails() {
  return (
    <dl className="netinfo">
      {[['Network', NETWORK.name], ['RPC address', NETWORK.rpc], ['Chain ID', String(NETWORK.id)], ['Symbol', NETWORK.symbol], ['Explorer', NETWORK.explorer]].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd><CopyButton text={value} /></div>)}
    </dl>
  );
}

/** Shown before any page that needs a wallet. */
export function Welcome({ bill }: { bill?: number }) {
  const { connect, busy, step, error, report, site, check, run, giveUp } = useStore();
  const wallets = useWallets();
  const [ready, setReady] = useState<{ app: boolean; money: boolean }>();
  const [slow, setSlow] = useState(false);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    if (site === 'off') void import('../lib/setup.ts').then((s) => s.rehearse()).then(setReady, () => setReady({ app: false, money: false }));
  }, [site]);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), 12_000);
    return () => clearTimeout(t);
  }, [busy, step]);
  const secret = bill ? getInvite(CHIPIN.toLowerCase(), bill) : null;
  const off = site === 'off';

  const start = (id?: string) => {
    setChoosing(false);
    if (!off) return void connect(id);
    void run('switch', async (onStep) => { await (await import('../lib/setup.ts')).switchOn(onStep, id); await check(); });
  };
  const networkTrouble = error.includes('did not change network');

  function actions() {
    if (busy) return (
      <div className="progress" role="status">
        <b>{step || 'Opening your wallet'}</b>
        {slow && <><p>{step.startsWith('Waiting') ? 'This can take a minute.' : 'Nothing showing? Open your wallet and look for a request.'}</p><Button kind="glass" onClick={giveUp}>Start again</Button></>}
      </div>
    );
    if (choosing) return <div className="wallets" role="group" aria-label="Choose a wallet">{wallets.map((w) => <button key={w.id} type="button" onClick={() => start(w.id)}>{w.icon && <img src={w.icon} alt="" />}{w.name}</button>)}</div>;
    if (wallets.length) return (
      <div className="actions">
        <Button kind="light" disabled={off && !ready?.app} onClick={() => (wallets.length > 1 ? setChoosing(true) : start())}>{off ? 'Switch on' : 'Connect wallet'}</Button>
        {off && <a className="btn btn-glass" href={FAUCET} target="_blank" rel="noopener noreferrer">Get test BNB</a>}
      </div>
    );
    return (
      <>
        <div className="actions">
          <a className="btn btn-light" href={metamask(off ? '#bills' : '')}>Open in MetaMask</a>
          <CopyButton kind="glass" label={secret ? 'Copy my invite' : 'Copy link'} text={secret ? linkFor(bill!, secret) : `${location.origin}/#bills`} />
        </div>
        <p className="note">Using Rabby or another wallet? Copy the link and open it in your wallet's browser.</p>
      </>
    );
  }

  return (
    <Backdrop photo="dinner-wide" tall="dinner-tall" className="screen" first>
      {site === 'checking' ? <div role="status"><span className="sr">Loading</span></div> : site === 'offline' ? (
        <div><h1>We cannot reach the network</h1><p className="lead">Your money is not affected.</p><Button kind="light" onClick={check}>Try again</Button></div>
      ) : (
        <div>
          <h1>{off ? 'One last step before Chip In opens' : secret ? 'You are invited to a bill' : 'Welcome to Chip In'}</h1>
          <p className="lead">{off ? 'Someone needs to switch it on once. It costs a little test BNB and gives them no special control.' : secret ? 'Connect your wallet to set your limit.' : 'Connect your wallet to start or join a bill.'}</p>
          {off
            ? !busy && !error && <p role="status"><b>{!ready ? 'Checking the network' : ready.app && ready.money ? 'Ready to switch on' : ready.app ? 'Ready, but test money is unavailable' : 'The network is busy. Try again soon.'}</b></p>
            : <ul className="ticks"><li><Tick />Connecting never moves money</li><li><Tick />You approve every payment</li><li><Tick />We never ask for your recovery phrase</li></ul>}
          {error && !busy && <p className="trouble" role="alert">{error}{report && <CopyReport key={report} report={report} />}</p>}
          {actions()}
          <p className="note"><a href="#terms">Terms</a>, <a href="#privacy">privacy policy</a> and <a href="#cookies">cookie policy</a></p>
          {(networkTrouble || (slow && step.includes('test network'))) && <NetworkDetails />}
        </div>
      )}
    </Backdrop>
  );
}
