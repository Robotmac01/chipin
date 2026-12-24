import { openSoon } from '../lib/soon.ts';
import { useSettled, useWaiting } from '../lib/typing.ts';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ago, load, say } from '../lib/alerts.ts';
import { deadlineLink, nameOf, regulars, reminderLink, saveRegular, setDraft, setName, shorten } from '../lib/book.ts';
import { photoFor, timeLeft } from '../lib/look.ts';
import { format, parse } from '../lib/money.ts';
import { isGuest } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { type Bill, MAX_CHECKS, MAX_PEOPLE, MIN_PEOPLE, type Mine, RESCUE_DELAY, type Step } from '../lib/types.ts';
import { Button, Hidden, QrCode, Secret, Tick } from '../ui/Bits.tsx';
import { Face, TablePhotos } from '../ui/Face.tsx';
import { LimitHelp } from '../ui/LimitHelp.tsx';
import { Faces } from './Bills.tsx';
import '../ui/helpers.css';
import './board.css';
import './dashboard.css';

/** Names live in this browser only, so friends are easier to recognise than addresses. */
function Person({ address, you }: { address: string; you: boolean }) {
  const [name, change] = useState(() => nameOf(address));
  const [editing, setEditing] = useState(false);
  if (you) return <span>You</span>;
  if (!editing) return <button type="button" className="person" onClick={() => setEditing(true)} aria-label={`Name ${name || shorten(address)}`}>{name || shorten(address)}<small>{name ? 'Edit' : 'Add name'}</small></button>;
  return (
    <form className="naming" onSubmit={(e) => { e.preventDefault(); setName(address, name); change(name.trim()); setEditing(false); }}>
      <input autoFocus aria-label="Name" value={name} maxLength={24} onChange={(e) => change(e.target.value)} placeholder="Name" /><button type="submit">Save</button>
    </form>
  );
}

/** A picture for the group chat once the bill is paid. */
function PaidCard({ title, people }: { title: string; people: number }) {
  const [card, setCard] = useState<{ file: File; preview: string }>();
  const make = async () => {
    const made = card ?? (await (await import('../lib/card.ts')).paidCard(title, people));
    setCard(made);
    if (navigator.canShare?.({ files: [made.file] })) navigator.share({ files: [made.file] }).catch(() => {});
  };
  return <>{card && <img className="paid-card" src={card.preview} alt={`${title}, paid in full by ${people} people`} />}<Button kind="quiet" onClick={make}>{card ? 'Share picture' : 'Make a picture for the group'}</Button>{card && !navigator.canShare?.({ files: [card.file] }) && <small>Press and hold the picture to save it.</small>}</>;
}

function Regularly({ title, amount, payee }: { title: string; amount: string; payee: string }) {
  const [saved, setSaved] = useState(() => regulars().some((r) => r.title === title));
  return <Button kind="quiet" disabled={saved} onClick={() => { saveRegular({ title, amount, payee }); setSaved(true); }}>{saved ? 'Saved to regular bills' : 'Save as a regular bill'}</Button>;
}

function Invite({ link, title, seats, left }: { link: string; title: string; seats: number; left: string }) {
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState(false);
  const text = `Join "${title}" on Chip In. Set the most you can pay. Nobody will see it. ${seats === 1 ? '1 seat' : `${seats} seats`} open, ${left}.`;
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt('Copy this link', link); }
  }
  return (
    <section className="card invite">
      <h2>Invite friends</h2>
      <div className="actions">
        {typeof navigator.share === 'function'
          ? <Button onClick={() => { navigator.share({ text, url: link }).catch(() => {}); }}>Share</Button>
          : <a className="btn btn-main" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        <Button kind="quiet" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</Button>
        <Button kind="quiet" aria-expanded={qr} onClick={() => setQr(!qr)}>{qr ? 'Hide code' : 'QR code'}</Button>
      </div>
      {qr && <QrCode text={link} />}
    </section>
  );
}
const STEPS: Step[] = ['Working out the split', 'Checking the answer', 'Paying the bill'];

export function BillPage({ id }: { id: number }) {
  const { api, version, run, busy } = useApp();
  const [bill, setBill] = useState<Bill>();
  const [missing, setMissing] = useState(false);
  const [mine, setMine] = useState<Mine>();
  const [amount, setAmount] = useState('');
  const [problem, setProblem] = useState('');
  const [step, setStep] = useState<Step>();
  const [short, setShort] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const ask = useRef(0), waiting = useWaiting(`bill-${id}`);
  useSettled(parse(amount), (cents) => api.ahead(cents), bill?.status === 'open' && !busy);

  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { api.get(id).then(setBill, () => setMissing(true)); }, [api, id, version]);

  // Opening your numbers asks your wallet for a signature, so wait for a tap.
  const stamp = bill && `${bill.status}/${bill.joined}/${bill.checks}`;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open || !stamp) return;
    const n = ++ask.current;
    openSoon(`bill-${id}`, () => api.mine(id), (m) => { if (n === ask.current) setMine(m); }).catch(() => {});
  }, [api, id, open, stamp]);

  // Zama can take a while to answer. Keep asking, then finish by itself, or offer the button when a wallet has to confirm.
  const [answered, setAnswered] = useState(false), stuck = bill?.status === 'checking' && !step && busy !== 'split';
  useEffect(() => {
    if (!stuck || answered) return;
    let on = true;
    openSoon(`answer-${id}`, () => api.answered(id), () => { if (on) setAnswered(true); }).catch(() => {});
    return () => { on = false; };
  }, [api, id, stuck, answered]);
  const finish = useRef(() => {});
  useEffect(() => {
    if (!answered || !stuck || !bill?.joined || !isGuest(api.account)) return;
    // Several people may have this page open, so do not all press at once.
    const t = setTimeout(() => { void api.get(id).then((b) => (b.status === 'checking' ? finish.current() : setBill(b)), () => {}); }, Math.random() * 6000);
    return () => clearTimeout(t);
  }, [api, id, answered, stuck, bill?.joined]);

  if (missing) return <div className="empty"><h1>Could not open this bill</h1><p>Check the link and your connection, then try again.</p><a className="btn btn-main" href="#bills">See your bills</a></div>;
  if (!bill) return <p className="loading" role="status">Loading</p>;
  const b = bill;
  const late = now >= b.deadline;
  const enough = b.people.length >= MIN_PEOPLE;
  const canSplit = b.youOrganise || late;
  const payee = b.payee.toLowerCase() === api.account.toLowerCase() ? 'You' : nameOf(b.payee) || shorten(b.payee);
  const link = b.youOrganise ? api.inviteLink(id) : null;

  async function add(e: FormEvent) {
    e.preventDefault();
    const cents = parse(amount);
    if (!cents) return setProblem('Enter an amount, like 80 or 45.50.');
    setProblem('');
    const first = !bill?.joined, ok = await run('chip', async () => { await api.chipIn(id, cents); setAmount(''); setShort(false); setOpen(true); return true; });
    // Someone who typed a name wants friends to see it. If this fails they are still on the bill, and can do it from their page.
    if (ok && first && isGuest(api.account)) await run('name', async (onStep) => { try { onStep('Showing your name to the table'); await (await import('../lib/faces.ts')).sayWho(api.kit, id, () => {}); } catch { /* Optional. */ } });
  }
  async function split() {
    setShort(false);
    const covered = await run('split', () => api.split(id, setStep));
    setStep(undefined);
    if (covered === false) setShort(true);
  }
  finish.current = () => { setAnswered(false); void split(); };
  const reveal = waiting ? <small role="status">Zama is catching up. Your numbers open here by themselves.</small> : !open && <Button kind="quiet" busy={busy === 'mine'} onClick={() => run('mine', () => openSoon(`bill-${id}`, () => api.mine(id), (m) => { setMine(m); setOpen(true); }))}>{busy === 'mine' ? 'Opening' : 'Show my numbers'}</Button>;

  const form = (label: string, action: string) => (
    <form onSubmit={add} noValidate className="limit">
      <label htmlFor="amount">{label}</label>
      <input id="amount" value={amount} onChange={(e) => { setAmount(e.target.value); setProblem(''); }} placeholder="$0" className="big-input" inputMode="decimal" autoComplete="off" aria-invalid={Boolean(problem)} />
      {problem && <small className="problem" role="alert">{problem}</small>}
      <LimitHelp onPick={(a) => { setAmount(a); setProblem(''); }} />
      <button className="btn btn-main" disabled={busy === 'chip'} aria-busy={busy === 'chip'}>{busy === 'chip' ? 'Sealing your limit' : action}</button>
      {busy === 'chip' && <small role="status">This can take a minute. Keep this page open{isGuest(api.account) ? '.' : ' and watch for your wallet.'}</small>}
    </form>
  );

  function panel() {
    if (step) return (
      <><h2>Splitting the bill</h2><ol className="steps">{STEPS.map((s) => {
        const at = STEPS.indexOf(step!), i = STEPS.indexOf(s);
        return <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>{i < at ? <Tick /> : <i aria-hidden="true" />}{s}</li>;
      })}</ol></>
    );
    if (b.status === 'paid') {
      if (!b.joined) return <><h2>Bill paid</h2><p>{payee} received the full amount.</p></>;
      if (mine?.share == null) return <><h2>Bill paid</h2><p>Your share is ready.</p>{reveal}<PaidCard title={b.title} people={b.people.length} /></>;
      return (
        <><h2>Bill paid</h2><p>{payee} received the full amount. The rest of your limit is back in your balance.</p>
          <div className="share"><span>You paid</span><Secret label="what you paid">{format(mine.share)}</Secret></div>
          <div className="actions">
            {b.youOrganise && <a className="btn btn-main" href="#new" onClick={() => setDraft({ title: b.title, amount: mine.total ? String(mine.total / 100) : '', payee: b.payee })}>Split again</a>}
            <a className="btn btn-quiet" href={reminderLink(b.title)} target="_blank" rel="noopener noreferrer">Remind me monthly</a>
            {b.youOrganise && <Regularly title={b.title} amount={mine.total ? String(mine.total / 100) : ''} payee={b.payee} />}
          </div><PaidCard title={b.title} people={b.people.length} /></>
      );
    }
    if (b.status === 'cancelled') return (
      <><h2>Bill cancelled</h2>{b.joined
        ? <><p>Nothing was paid. Your full limit is ready to take back.</p><Button busy={busy === 'leave'} onClick={() => run('leave', () => api.leave(id))}>Take my money back</Button></>
        : <p>Nothing was paid and none of your money is here.</p>}</>
    );
    if (b.status !== 'open') return <><h2>Almost done</h2><p>{b.status !== 'checking' || answered ? 'The answer is in. One more step pays the bill.' : `The split is saved. Zama is checking the answer. ${isGuest(api.account) ? 'This page finishes it by itself.' : 'You can finish it here when it is ready.'}`}</p><Button busy={busy === 'split'} onClick={split}>Continue</Button></>;

    if (!b.joined) {
      if (!b.invited) return <><h2>You need an invite</h2><p>Ask the organiser for the link to this bill.</p></>;
      if (late) return <><h2>Time is up</h2><p>Chipping in has closed for this bill.</p></>;
      if (b.people.length >= MAX_PEOPLE) return <><h2>This bill is full</h2><p>A bill can have up to six people.</p></>;
      return <><h2>What can you afford?</h2><p>Enter the most you can pay. You will often pay less, never more.</p>{form('Your secret limit', 'Chip in')}</>;
    }
    const spent = b.checks >= MAX_CHECKS;
    return (
      <>
        <h2>{spent ? 'Not covered' : short ? 'Not enough yet' : b.checks > 0 ? 'Ready to try again' : enough ? 'Ready to split' : 'You are in'}</h2>
        <p>{spent ? 'This bill has used its three tries. Take your money back and start a new one.'
          : short ? 'Nothing was paid and nobody is named. Anyone can add more, then try again.'
            : b.checks > 0 ? 'The last try did not cover the bill. Anyone can still add more.'
            : enough ? (canSplit ? 'Split now, or wait for more people.' : 'The organiser can split it now. Anyone can once time is up.')
              : `Waiting for ${MIN_PEOPLE - b.people.length} more. A bill needs at least three people.`}</p>
        {!spent && enough && canSplit && <Button busy={busy === 'split'} onClick={split}>{b.checks > 0 ? `Try again, ${MAX_CHECKS - b.checks} left` : 'Split the bill'}</Button>}
        {!spent && !late && <details className="extra"><summary>Add to my limit</summary>{form('How much more?', 'Add')}</details>}
        <Button kind="text" busy={busy === 'leave'} onClick={() => run('leave', () => api.leave(id))}>{busy === 'leave' ? 'Returning your money' : 'Leave and take my money back'}</Button>
      </>
    );
  }

  const news = load(api.account).items.filter((i) => i.bill === id);
  const stage = b.status === 'paid' ? 3 : b.status !== 'open' ? 2 : enough ? 1 : 0;
  return (
    <div className="bill">
      <a className="back" href="#bills">Your bills</a>
      <header className="bill-top">
        <img src={`/photos/${photoFor(b.title)}.webp?2`} alt="" />
        <span className={b.status === 'paid' ? 'lead-time is-green' : 'lead-time'}>{b.status === 'paid' ? 'Paid in full' : b.status === 'cancelled' ? 'Cancelled' : timeLeft(b.deadline - now)}</span>
        <h1>{b.title}</h1>
        <div><Faces bill={b} empty={b.status === 'open'} size={40} />{b.status === 'open' && !late && <a href={deadlineLink(b.title, id, b.deadline)} target="_blank" rel="noopener noreferrer">Remind me</a>}</div>
      </header>
      {b.status !== 'cancelled' && <ol className="stages" aria-label="Progress">{['Invite', 'Limits', 'Split', 'Paid'].map((name, i) => <li key={name} className={i < stage || b.status === 'paid' ? 'is-done' : i === stage ? 'is-now' : ''} aria-current={i === stage ? 'step' : undefined}>{name}</li>)}</ol>}
      <div className="bill-grid">
        <div className="bill-side">
          <section className="card panel" aria-live="polite">{panel()}</section>
          {b.status === 'open' && !step && link && b.people.length < MAX_PEOPLE && !late && <Invite link={link} title={b.title} seats={MAX_PEOPLE - b.people.length} left={timeLeft(b.deadline - now)} />}
        </div>
        <section className="details">
          <dl>
            <div><dt>Total</dt><dd>{mine?.total != null ? format(mine.total) : <Hidden />}</dd></div>
            <div><dt>Paid to</dt><dd>{payee}</dd></div>
          </dl>
          <section className="bill-people">
            <h2>{b.people.length} of {MAX_PEOPLE} people</h2>
            <ul>{b.people.map((p) => <li key={p.address}><Face address={p.address} you={p.you} size={40} /><Person address={p.address} you={p.you} />{p.you && mine && b.status !== 'paid' ? <strong>{format(mine.limit)}</strong> : <Hidden />}</li>)}</ul>
            {(b.joined || b.youOrganise) && <TablePhotos bill={id} people={b.people.map((p) => p.address)} />}
            {b.status === 'open' && !step && <div className="actions">
              {(b.joined || b.youOrganise) && reveal}
              {b.youOrganise && <Button kind="text" busy={busy === 'cancel'} onClick={() => { if (confirm('Cancel this bill? Everyone can take their money back.')) void run('cancel', () => api.cancel(id)); }}>Cancel bill</Button>}
            </div>}
          </section>
          {news.length > 0 && <section className="bill-news"><h2>History</h2><ul className="activity">{news.map((i) => <li key={i.key}><span>{say(i, nameOf)}</span><time dateTime={new Date(i.at * 1000).toISOString()}>{ago(i.at, now)}</time></li>)}</ul></section>}
          {b.status !== 'paid' && b.status !== 'cancelled' && now >= b.deadline + RESCUE_DELAY && <Button kind="quiet" className="bill-late" busy={busy === 'rescue'} onClick={() => run('rescue', () => api.rescue(id))}>Unlock everyone's money</Button>}
        </section>
      </div>
    </div>
  );
}
