import { useState } from 'react';
import { useBills } from '../lib/bills.ts';
import { nameOf, setDraft, setName, shorten } from '../lib/book.ts';
import { useFace } from '../lib/cache.ts';
import { useApp } from '../lib/store.tsx';
import { friends } from '../lib/history.ts';
import { Face, useTable } from '../ui/Face.tsx';
import { Panel } from '../ui/Shell.tsx';

function Friend({ address, bills, last }: ReturnType<typeof friends>[number]) {
  const [name, change] = useState(() => nameOf(address)), [editing, setEditing] = useState(false), [copied, setCopied] = useState(false);
  const label = nameOf(address) || shorten(address);
  return (
    <li>
      <Face address={address} size={52} />
      {editing ? <form className="rename" onSubmit={(e) => { e.preventDefault(); setName(address, name); setEditing(false); }}><input autoFocus aria-label="Name" value={name} maxLength={24} placeholder="Name" onChange={(e) => change(e.target.value)} /><button className="pill pill-main">Save</button></form>
        : <span><b>{label}</b><small>{bills} {bills === 1 ? 'bill' : 'bills'} together. Last: {last.title}</small></span>}
      {!editing && <div className="row-acts"><button type="button" className="pill" onClick={() => setEditing(true)}>{nameOf(address) ? 'Rename' : 'Add name'}</button><button type="button" className="pill" onClick={() => navigator.clipboard?.writeText(address).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy'}</button><a className="pill" href={`#send-${address}`} aria-label={`Send money to ${label}`}>Send</a><a className="pill" href="#new" onClick={() => setDraft({ title: '', amount: '', payee: address })} aria-label={`Start a bill that pays ${label}`}>Pay by bill</a></div>}
    </li>
  );
}
export function People() {
  const { api, run, busy } = useApp(), { bills } = useBills(), mine = useFace(api.account);
  const { table, show } = useTable(friends(bills ?? []).map((f) => f.address).slice(0, 60));
  if (!bills) return <div className="ghosts" role="status"><span className="sr">Loading</span><i /><i /></div>;
  const all = friends(bills);
  if (!all.length) return <Panel title="No one yet" className="blank"><p>People appear here once you share a bill.</p><a className="btn btn-main" href="#new">Start a bill</a></Panel>;
  return <>
    <Panel title="You" end={<a href="#me">{mine ? 'Change' : 'Add your photo'}</a>}><div className="portrait"><Face address={api.account} you size={72} /><div><b>{mine?.name || shorten(api.account)}</b><small>{mine ? 'People on your bills can see this' : 'Friends see a pattern until you add a photo'}</small></div></div></Panel>
    {table.ready.length > 0 && <div className="photo-note"><span>{table.ready.length === 1 ? 'A photo is' : `${table.ready.length} photos are`} ready for you.</span><button type="button" className="pill pill-main" disabled={Boolean(busy)} onClick={() => run('faces', show)}>{busy === 'faces' ? 'Opening' : 'See their photos'}</button></div>}
    {table.closed > 0 && <p className="app-note">{table.closed} {table.closed === 1 ? 'photo is' : 'photos are'} still closed to you. Open a bill you share and choose Introduce everyone.</p>}
    <Panel title={`${all.length} ${all.length === 1 ? 'person' : 'people'}`} className="flush" end={<small>Names stay on this device</small>}><ul className="lines people">{all.map((f) => <Friend key={f.address} {...f} />)}</ul></Panel>
  </>;
}
