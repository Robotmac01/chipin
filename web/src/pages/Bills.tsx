import { useState } from 'react';
import { useBills, useNow } from '../lib/bills.ts';
import { nameOf, setDraft } from '../lib/book.ts';
import { timeLeft } from '../lib/look.ts';
import { type Bill, MAX_CHECKS, MAX_PEOPLE, MIN_PEOPLE } from '../lib/types.ts';
import { FaceRow, useTable } from '../ui/Face.tsx';
import { Icon, Panel } from '../ui/Shell.tsx';
import './board.css';

/** What a bill is waiting for, whether that is you, and what the button should say. */
export function next(b: Bill): [string, boolean, string] {
  if (b.status === 'paid') return ['Paid in full', false, 'Open'];
  if (b.status === 'cancelled') return b.joined ? ['Cancelled. Your money is waiting.', true, 'Take it back'] : ['Cancelled', false, 'Open'];
  if (b.status !== 'open') return ['The split did not finish', true, 'Continue'];
  if (!b.joined) return [b.youOrganise ? 'You have not set your limit' : 'You are invited', true, 'Set my limit'];
  if (b.checks >= MAX_CHECKS) return ['Not covered. Your money is waiting.', true, 'Take it back'];
  const need = MIN_PEOPLE - b.people.length;
  if (need > 0) return [`${need} more ${need === 1 ? 'person' : 'people'} needed`, b.youOrganise, b.youOrganise ? 'Invite friends' : 'Open'];
  return b.youOrganise ? ['Ready to split', true, 'Split it'] : ['Waiting for the organiser', false, 'Open'];
}
/** Sooner deadlines first, but finishing or refunding comes before anything else. */
const urgency = (b: Bill) => (b.status === 'open' && b.checks < MAX_CHECKS ? b.deadline : 0);
export const isOver = (b: Bill) => b.status === 'paid' || (b.status === 'cancelled' && !b.joined);
export const needsYou = (bills: Bill[]) => bills.filter((b) => !isOver(b) && next(b)[1]).sort((a, b) => urgency(a) - urgency(b));

export function Faces({ bill, empty = false, size = 32 }: { bill: Bill; empty?: boolean; size?: number }) {
  return <span role="img" aria-label={`${bill.people.length} of ${MAX_PEOPLE} people`}><FaceRow people={bill.people.map((p) => p.address)} me={bill.people.find((p) => p.you)?.address ?? ''} seats={empty ? Math.max(0, MIN_PEOPLE - bill.people.length) : 0} size={size} /></span>;
}

const TABS: [string, (b: Bill) => boolean][] = [['All', () => true], ['Needs you', (b) => !isOver(b) && next(b)[1]], ['Waiting', (b) => !isOver(b) && !next(b)[1]], ['Finished', isOver]];
export function Bills() {
  const { bills, failed } = useBills(), now = useNow(30_000);
  const [tab, setTab] = useState('All'), [find, setFind] = useState('');
  useTable((bills ?? []).flatMap((b) => b.people.map((p) => p.address)).slice(0, 60));
  if (failed && !bills) return <p role="alert" className="app-note"><b>Could not load your bills.</b> Check your connection and reload.</p>;
  if (!bills) return <div className="ghosts" role="status"><span className="sr">Loading</span><i /><i /><i /></div>;
  if (!bills.length) return <Panel title="No bills yet" className="blank"><p>Start one and send the link to at least two friends.</p><a className="btn btn-main" href="#new">Start a bill</a></Panel>;
  const match = TABS.find(([t]) => t === tab)![1], words = find.trim().toLowerCase();
  const shown = bills.filter((b) => match(b) && (!words || b.title.toLowerCase().includes(words) || b.people.some((p) => nameOf(p.address).toLowerCase().includes(words))));
  return (
    <>
      <div className="tools">
        <label className="find"><Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" size={18} /><span className="sr">Find a bill or a person</span><input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a bill or a person" /></label>
        <div className="seg" role="group" aria-label="Show">{TABS.map(([t, f]) => <button key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)}>{t}<small>{bills.filter(f).length}</small></button>)}</div>
      </div>
      <Panel title={tab === 'All' ? 'All bills' : tab} className="flush">
        {shown.length ? <ul className="lines">{shown.map((b) => { const [status, you] = next(b); return (
          <li key={b.id}><a href={`#bill-${b.id}`}><i className={`dot ${you && !isOver(b) ? 'is-hot' : b.status === 'paid' ? 'is-good' : ''}`} aria-hidden="true" /><span><b>{b.title}</b><small>{status}{b.status === 'open' && `. ${timeLeft(b.deadline - now)}`}</small></span><Faces bill={b} /></a>
            {isOver(b) && b.youOrganise && <a className="pill" href="#new" onClick={() => setDraft({ title: b.title, amount: '', payee: b.payee })} aria-label={`Split ${b.title} again`}>Again</a>}</li>); })}</ul> : <p className="app-note">Nothing matches.</p>}
      </Panel>
    </>
  );
}
