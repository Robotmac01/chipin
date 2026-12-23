import { useState } from 'react';
import { type Device, device, turnOff, turnOn } from '../lib/alerts.ts';
import { pack, unpack, wipe } from '../lib/backup.ts';
import { isGuest, readPass } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { NETWORK } from '../lib/wallet.ts';
import { CHIPIN } from '../gen/contract.ts';
import { Panel, useTheme } from '../ui/Shell.tsx';
import { save } from './Activity.tsx';

const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) => <button type="button" className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={onChange}><i /></button>;
export function Settings() {
  const { api, disconnect } = useApp(), [theme, setTheme] = useTheme(), [state, setState] = useState<Device>(device), [note, setNote] = useState('');
  const restore = async (file?: File) => { if (!file) return; try { unpack(await file.text(), localStorage); setNote('Restored. Your names, invites and regular bills are here.'); } catch (e) { setNote((e as Error).message.startsWith('This') ? (e as Error).message : 'That file could not be read.'); } };
  return (
    <div className="grid12">
      <div className="c7 pile">
        <Panel title="On this device"><ul className="set">
          <li><span><b>Dark theme</b><small>Applies to the app, not the website</small></span><Switch on={theme === 'dark'} label="Dark theme" onChange={() => setTheme(theme === 'dark' ? 'light' : 'dark')} /></li>
          {state !== 'none' && <li><span><b>Alerts</b><small>{state === 'blocked' ? 'Blocked in your browser settings' : 'While Chip In is open in a tab. Never shows an amount'}</small></span>{state !== 'blocked' && <Switch on={state === 'on'} label="Alerts" onChange={() => { if (state === 'on') setState(turnOff()); else void turnOn().catch(device).then(setState); }} />}</li>}
        </ul></Panel>
        <Panel title="Backup"><p>Friends&rsquo; names, invite links and regular bills live in this browser. Save a copy before you change phone. It holds invite links, so keep it private. It never holds a wallet key{isGuest(api.account) && <>. Your account has <a className="more-link" href="#me">its own link</a></>}</p>
          <div className="actions"><button type="button" className="pill pill-main" onClick={() => save('chip-in-backup.json', pack(localStorage), 'application/json')}>Save a backup</button><label className="pill">Restore<input type="file" accept="application/json,.json" className="sr" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label></div>{note && <p role="status">{note}</p>}</Panel>
        <Panel title="Clear this browser"><p>Removes names, opened photos, invites, alerts and receipts from here. Your bills and money stay on the chain.</p><button type="button" className="pill" onClick={() => { if (confirm(`Clear everything Chip In saved in this browser? Save a backup first if you organise a bill.${readPass() ? ' This also removes your Chip In account from here. Without its link you cannot get it back.' : ''}`)) { wipe(localStorage); location.hash = ''; location.reload(); } }}>Clear</button></Panel>
      </div>
      <div className="c5 pile">
        <Panel title="Account"><dl className="set"><div><dt>{isGuest(api.account) ? 'Chip In account' : 'Wallet'}</dt><dd className="mono">{api.account}</dd></div><div><dt>Network</dt><dd>{NETWORK.name}</dd></div></dl><button type="button" className="pill" onClick={disconnect}>{isGuest(api.account) ? 'Sign out' : 'Disconnect'}</button></Panel>
        <Panel title="More"><ul className="due"><li><a href="#activity">History</a></li><li><a href="#me">Your photo and name</a></li><li><a href="#plans">Plans</a></li><li><a href="#pots">Pots</a></li><li><a href="#send">Send or request</a></li><li><a href="#proof">Proof</a></li><li><a href="#check">Connection check</a></li><li><a href="#help">Help</a></li><li><a href="#privacy">Privacy policy</a></li><li><a href="#cookies">Cookie policy</a></li><li><a href="#terms">Terms of use</a></li><li><a href={`${NETWORK.explorer}/address/${CHIPIN}`} target="_blank" rel="noopener noreferrer">Contract on BscScan</a></li></ul></Panel>
      </div>
    </div>
  );
}
