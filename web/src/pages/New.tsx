import { useSettled } from '../lib/typing.ts';
import { type FormEvent, useEffect, useState } from 'react';
import { clearDraft, nameOf, payees, rememberPayee, shorten, takeDraft } from '../lib/book.ts';
import { photoFor } from '../lib/look.ts';
import { MAX_TOTAL, format, parse } from '../lib/money.ts';
import { isGuest } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { Items } from '../ui/Items.tsx';
import { TimePicker } from '../ui/TimePicker.tsx';
import { timeRule } from '../lib/span.ts';
import { OCCASIONS } from './Home.tsx';
import '../ui/helpers.css';
import './board.css';
import './new.css';

const WINDOWS = [[600, '10 min'], [900, '15 min'], [1800, '30 min'], [3600, '1 hour'], [86400, '1 day'], [259200, '3 days'], [604800, '1 week']] as const, LONGEST = 30 * 86400;

export function New({ occasion }: { occasion?: string }) {
  const { api, run, busy, step } = useApp();
  const [start] = useState(takeDraft);
  useEffect(clearDraft, []);
  useEffect(() => { void api.prepare(); }, [api]);
  const kind = OCCASIONS.find((o) => o.id === occasion);
  const [title, setTitle] = useState(start?.title ?? kind?.title ?? '');
  const [amount, setAmount] = useState(start?.amount ?? '');
  const [other, setOther] = useState(start?.payee ? start.payee.toLowerCase() !== api.account.toLowerCase() : kind?.id === 'rent');
  const [payee, setPayee] = useState(start?.payee ?? '');
  const [time, setTime] = useState<number>(86400);
  const [problem, setProblem] = useState<{ field: string; text: string }>();
  const total = parse(amount);
  useSettled(total, (cents) => api.ahead(cents), !busy);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = title.trim(), to = other ? payee.trim() : api.account;
    const stop = (field: string, text: string) => { setProblem({ field, text }); document.getElementById(field)?.focus(); };
    if (!total) return stop('amount', 'Enter the total, like 500 or 120.50.');
    if (total > MAX_TOTAL) return stop('amount', 'The most a bill can be is $100,000.');
    if (!name) return stop('title', 'Say what the bill is for.');
    if (new TextEncoder().encode(name).length > 60) return stop('title', 'Use up to 60 characters.');
    if (!/^0x[0-9a-fA-F]{40}$/.test(to)) return stop('payee', 'Enter a full wallet address, starting with 0x.');
    if (!time) return stop('time', timeRule(LONGEST));
    const id = await run('create', (onStep) => api.create({ title: name, total, payee: to, window: time }, onStep));
    if (!id) return;
    if (other) rememberPayee(to);
    location.hash = `#bill-${id}`;
  }
  const field = (name: string) => ({ id: name, 'aria-invalid': problem?.field === name, 'aria-describedby': problem?.field === name ? `${name}-problem` : undefined, autoComplete: 'off' });
  const note = (name: string) => problem?.field === name && <small className="problem" id={`${name}-problem`} role="alert">{problem.text}</small>;

  return (
    <div className="new-grid">
    <form className="new" onSubmit={submit} onChange={() => setProblem(undefined)} noValidate>
      <h1>{start?.payee ? 'Split it again' : 'Start a bill'}</h1>
      <div className="amount"><label htmlFor="amount">Total</label><div><span aria-hidden="true">$</span><input {...field('amount')} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" inputMode="decimal" /></div>{note('amount')}</div>
      <Items onTotal={(a) => { setAmount(a); setProblem(undefined); }} />
      <div className="field"><label htmlFor="title">What is it for?</label><input {...field('title')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Birthday dinner" maxLength={60} />{note('title')}</div>
      <fieldset><legend>Who gets paid?</legend>
        <div className="switch"><button type="button" aria-pressed={!other} onClick={() => setOther(false)}>I already paid</button><button type="button" aria-pressed={other} onClick={() => setOther(true)}>Someone else</button></div>
        {other && (
          <div className="field">
            <label className="sr" htmlFor="payee">Wallet address</label>
            <input {...field('payee')} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Wallet address, 0x" spellCheck={false} />{note('payee')}
            {payees().length > 0 && <div className="chips">{payees().map((a) => <button key={a} type="button" onClick={() => { setPayee(a); setProblem(undefined); }}>{nameOf(a) || shorten(a)}</button>)}</div>}
            <small>Check it carefully. It cannot be changed later.</small>
          </div>
        )}
      </fieldset>
      <TimePicker legend="Time to join" choices={WINDOWS} most={LONGEST} value={time} onChange={setTime} problem={problem?.field === 'time'} />
      <button className="btn btn-main" disabled={busy === 'create'} aria-busy={busy === 'create'}>{busy === 'create' ? step || 'Creating' : 'Create bill'}</button>
      {busy === 'create' && <small role="status">{step === 'Confirm in your wallet' ? isGuest() ? 'Creating your bill.' : 'Open your wallet if nothing appears.' : 'This can take a minute or two the first time. Keep this page open.'}</small>}
    </form>
    <aside className="preview" aria-label="Preview">
      <img src={`/photos/${photoFor(title)}.webp?2`} alt="" />
      <h2>{title.trim() || 'Your bill'}</h2>
      <strong>{total ? format(total) : '$0'}</strong>
      <p>{total ? `${format(Math.round(total / 3))} each with 3 people, ${format(Math.round(total / 6))} with 6. Less for anyone who needs it.` : 'Three to six people can chip in.'}</p>
      {time > 0 && <p>Closes {new Date(Date.now() + time * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>}
    </aside>
    </div>
  );
}
