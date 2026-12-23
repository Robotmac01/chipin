import { useState } from 'react';
import { ago, load } from '../lib/alerts.ts';
import { useBills, useNow } from '../lib/bills.ts';
import { csv } from '../lib/history.ts';
import { receipts } from '../lib/receipts.ts';
import { useApp } from '../lib/store.tsx';
import { openVault, useVault } from '../lib/vault.ts';
import { NETWORK } from '../lib/wallet.ts';
import { Panel } from '../ui/Shell.tsx';

export function save(name: string, text: string, type: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export function Activity() {
  const { api, run, busy } = useApp(), { bills } = useBills(), now = useNow(30_000), vault = useVault(api.account);
  const [tab, setTab] = useState<'bills' | 'chain'>('bills');
  const news = load(api.account).items, mine = receipts(api.account), settled = bills?.some((b) => b.status === 'paid' && b.joined);
  const records = () => run('records', async () => { if (!vault) await openVault(api, bills ?? []); });
  return (
    <>
      <div className="tools"><div className="seg" role="group" aria-label="Show"><button type="button" aria-pressed={tab === 'bills'} onClick={() => setTab('bills')}>On your bills</button><button type="button" aria-pressed={tab === 'chain'} onClick={() => setTab('chain')}>Your transactions<small>{mine.length}</small></button></div>
        {settled && (vault ? <button type="button" className="pill" onClick={() => save('chip-in-records.csv', csv(vault.rows), 'text/csv')}>Download my records</button> : <button type="button" className="pill" disabled={Boolean(busy)} onClick={records}>{busy === 'records' ? 'Opening' : 'Open my records'}</button>)}</div>
      {tab === 'bills'
        ? <Panel title="On your bills" className="flush">{news.length ? <ul className="lines">{news.map((n) => <li key={n.key}><a href={`#bill-${n.bill}`}><i className={`dot ${n.read ? '' : 'is-hot'}`} aria-hidden="true" /><span><b>{n.title}</b><small>{n.text}</small></span><time>{ago(n.at, now)}</time></a></li>)}</ul> : <p className="app-note">When someone joins, leaves or pays, it shows here.</p>}</Panel>
        : <Panel title="Your transactions" className="flush" end={<small>From this device</small>}>{mine.length ? <ul className="lines">{mine.map((r) => <li key={r.hash}><a href={`${NETWORK.explorer}/tx/${r.hash}`} target="_blank" rel="noopener noreferrer"><i className="dot is-good" aria-hidden="true" /><span><b>{r.what}</b><small>{r.hash.slice(0, 14)}...{r.hash.slice(-6)}</small></span><time>{ago(r.at, now)}</time></a></li>)}</ul> : <p className="app-note">Each payment you approve from now on is listed here with its BscScan link.</p>}</Panel>}
    </>
  );
}
