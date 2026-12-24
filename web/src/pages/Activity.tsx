import { useEffect, useState } from 'react';
import { type Alert, load, markRead } from '../lib/alerts.ts';
import { useBills, useNow } from '../lib/bills.ts';
import { csv } from '../lib/history.ts';
import { receipts } from '../lib/receipts.ts';
import { useApp } from '../lib/store.tsx';
import { openVault, useVault } from '../lib/vault.ts';
import { NETWORK } from '../lib/wallet.ts';
import { NewsLine } from '../ui/News.tsx';

export function save(name: string, text: string, type: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const dayOf = (at: number) => { const d = new Date(at * 1000), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400_000); return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en', { day: 'numeric', month: 'long' }); };
const SHOW = [['all', 'Everything'], ['people', 'People'], ['tx', 'Transactions']] as const, EMPTY = { all: 'When a friend joins or you approve a payment, it shows here.', people: 'When a friend accepts your invite, their name shows here.', tx: 'Each payment you approve is listed here with its BscScan link.' };
/** Who joined, what was paid and what you signed, newest first. Kept on this device. */
export function Activity() {
  const { api, run, busy } = useApp(), { bills } = useBills(), now = useNow(30_000), opened = useVault(api.account), vault = opened?.part ? null : opened;
  const [tab, setTab] = useState<(typeof SHOW)[number][0]>('all'), [unread] = useState(() => new Set(load(api.account).items.filter((a) => !a.read).map((a) => a.key)));
  useEffect(() => markRead(api.account), [api]);
  const signed = receipts(api.account).map((r): Alert => ({ key: r.hash, bill: r.bill, title: r.what, text: `${r.hash.slice(0, 10)}...${r.hash.slice(-6)}`, at: r.at, read: true, to: `${NETWORK.explorer}/tx/${r.hash}`, kind: 'tx' }));
  const all = [...load(api.account).items, ...signed].filter((a) => tab === 'all' || (tab === 'tx' ? a.kind === 'tx' : a.who)).sort((a, b) => b.at - a.at), days = new Map<string, Alert[]>();
  for (const a of all) { const d = dayOf(a.at); days.set(d, [...(days.get(d) ?? []), a]); }
  const settled = bills?.some((b) => b.status === 'paid' && b.joined), records = () => run('records', async () => { if (!vault) await openVault(api, bills ?? []); });
  return (
    <>
      <div className="tools"><div className="seg" role="group" aria-label="Show">{SHOW.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
        {settled && (vault ? <button type="button" className="pill" onClick={() => save('chip-in-records.csv', csv(vault.rows), 'text/csv')}>Download my records</button> : <button type="button" className="pill" disabled={Boolean(busy)} onClick={records}>{busy === 'records' ? 'Opening' : 'Open my records'}</button>)}</div>
      <section className="panel-box flush history" aria-label="History">{all.length ? [...days].map(([day, list]) => <div key={day}><h2 className="day">{day}</h2><ul className="lines">{list.map((a) => <NewsLine key={a.key} a={a} now={now} fresh={unread.has(a.key)} />)}</ul></div>) : <p className="app-note">{EMPTY[tab]}</p>}</section>
    </>
  );
}
