import { POTS } from '../gen/contract.ts';
import { openSoon } from '../lib/soon.ts';
import { useSettled, useWaiting } from '../lib/typing.ts';
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react';
import { useNow } from '../lib/bills.ts';
import { nameOf, payees, rememberPayee, shorten } from '../lib/book.ts';
import { timeLeft } from '../lib/look.ts';
import { MAX_TOTAL, format, parse } from '../lib/money.ts';
import type { Pot } from '../lib/pots.ts';
import { isGuest } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { Button, QrCode, Secret } from '../ui/Bits.tsx';
import { Face, FaceRow } from '../ui/Face.tsx';
import { Icon, PLUS, Panel } from '../ui/Shell.tsx';
import { TimePicker } from '../ui/TimePicker.tsx';
import { timeRule } from '../lib/span.ts';

const lib = () => import('../lib/pots.ts');
const LEAST = 3, TRIES = 3, RESCUE = 3 * 86400;
const who = (address: string, me: string) => (address.toLowerCase() === me.toLowerCase() ? 'You' : nameOf(address) || shorten(address));

export function usePots() {
  const { api, version } = useApp(), [pots, setPots] = useState<Pot[]>(), [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; lib().then((l) => l.listPots(api.account)).then((p) => { if (on) { setPots(p); setFailed(false); } }, () => on && setFailed(true)); return () => { on = false; }; }, [api, version]);
  return { pots, failed };
}
export function status(p: Pot) {
  if (p.status === 'paid') return 'Paid out';
  if (p.status === 'cancelled') return p.joined ? 'Cancelled. Your gift is waiting.' : 'Cancelled';
  if (p.status !== 'open') return 'Almost done';
  if (!p.joined && p.invited) return 'You are invited';
  const need = LEAST - p.people.length;
  return need > 0 ? `${need} more ${need === 1 ? 'person' : 'people'} needed` : `${p.people.length} people gave`;
}
export function PotLines({ pots, now, me }: { pots: Pot[]; now: number; me: string }) {
  return <ul className="lines">{pots.map((p) => <li key={p.id}><a href={`#pot-${p.id}`}><i className={`dot ${p.status === 'paid' ? 'is-good' : p.status === 'open' ? 'is-hot' : ''}`} aria-hidden="true" /><span><b>{p.title}</b><small>{status(p)}{p.status === 'open' && `. ${timeLeft(p.deadline - now)}`}</small></span><FaceRow people={p.people} me={me} size={30} max={4} /></a></li>)}</ul>;
}
export function Pots() {
  const { api } = useApp(), { pots, failed } = usePots(), now = useNow(30_000);
  if (failed && !pots) return <p role="alert" className="app-note"><b>Could not load your pots.</b> Check your connection and reload.</p>;
  if (!pots) return <div className="ghosts" role="status"><span className="sr">Loading</span><i /><i /></div>;
  if (!pots.length) return <Panel title="Collect for something" className="blank"><p>A leaving gift, a wedding, a friend in need. Everyone gives what they like and nobody sees who gave what.</p><a className="btn btn-main" href="#newpot">Start a pot</a></Panel>;
  return <Panel title={`${pots.length} ${pots.length === 1 ? 'pot' : 'pots'}`} className="flush" end={<a href="#newpot">Start a pot</a>}><PotLines pots={pots} now={now} me={api.account} /></Panel>;
}

const IDEAS = ['Birthday gift', 'Leaving gift', 'Wedding', 'New baby', 'Fundraiser'];
const WINDOWS = [[600, '10 min'], [900, '15 min'], [1800, '30 min'], [86400, '1 day'], [604800, '1 week'], [2592000, '1 month'], [7776000, '3 months']] as const, LONGEST = 90 * 86400;
export function NewPot() {
  const { api, run, busy, step } = useApp();
  const [title, setTitle] = useState(''), [payee, setPayee] = useState(''), [goal, setGoal] = useState(''), [time, setTime] = useState<number>(604800), [problem, setProblem] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = title.trim(), cents = goal.trim() ? parse(goal) : 0;
    if (!name) return setProblem('Say what the pot is for.');
    if (new TextEncoder().encode(name).length > 60) return setProblem('Use up to 60 characters for the name.');
    if (!/^0x[0-9a-fA-F]{40}$/.test(payee.trim())) return setProblem('Enter the full wallet address of the person who gets it.');
    if (cents === null || cents > MAX_TOTAL) return setProblem('Enter a goal up to $100,000, or leave it empty.');
    if (!time) return setProblem(timeRule(LONGEST));
    const id = await run('newpot', async (onStep) => (await lib()).createPot(api.kit, { title: name, payee: payee.trim(), window: time, goal: cents }, onStep));
    if (id) { rememberPayee(payee.trim()); location.hash = `#pot-${id}`; }
  }
  const known = payees();
  return (
    <div className="new-grid">
      <form className="new" onSubmit={submit} onChange={() => setProblem('')} noValidate>
        <div className="field"><label htmlFor="pot-title">What is it for?</label><input id="pot-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Leaving gift for Tobi" maxLength={60} autoComplete="off" /><div className="chips">{IDEAS.map((i) => <button key={i} type="button" onClick={() => setTitle(i)}>{i}</button>)}</div></div>
        <div className="field"><label htmlFor="pot-payee">Who gets it?</label><input id="pot-payee" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Wallet address, 0x" spellCheck={false} autoComplete="off" /><div className="chips"><button type="button" onClick={() => setPayee(api.account)}>Me, to buy it</button>{known.map((a) => <button key={a} type="button" onClick={() => setPayee(a)}>{nameOf(a) || shorten(a)}</button>)}</div><small>Check it carefully. It cannot be changed later.</small></div>
        <div className="field"><label htmlFor="pot-goal">Goal, if there is one</label><input id="pot-goal" className="big-input" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="$0" inputMode="decimal" autoComplete="off" /><small>With a goal, it is all or nothing. Without one, they get whatever is collected.</small></div>
        <TimePicker legend="Open for" choices={WINDOWS} most={LONGEST} value={time} onChange={(t) => { setTime(t); setProblem(''); }} />
        {problem && <small className="problem" role="alert">{problem}</small>}
        <button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'newpot'}>{busy === 'newpot' ? step || 'Creating' : 'Create pot'}</button>
        {busy === 'newpot' && <small role="status">{isGuest() ? 'This can take a minute.' : 'Open your wallet if nothing appears.'}</small>}
      </form>
      <aside className="preview pot-preview" aria-label="Preview"><h2>{title.trim() || 'Your pot'}</h2><strong>{parse(goal) ? format(parse(goal)!) : 'Any amount'}</strong><p>Three to thirty people can give. Amounts stay secret, even from {payee ? who(payee, api.account).replace('You', 'you') : 'the person who gets it'}.</p></aside>
    </div>
  );
}

function Share({ link, title }: { link: string; title: string }) {
  const [copied, setCopied] = useState(false), [qr, setQr] = useState(false), text = `Give to "${title}" on Chip In. Any amount. Nobody will see how much.`;
  return <Panel title="Invite people"><div className="actions">
    {typeof navigator.share === 'function' ? <Button onClick={() => { navigator.share({ text, url: link }).catch(() => {}); }}>Share</Button> : <a className="btn btn-main" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
    <Button kind="quiet" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => prompt('Copy this link', link))}>{copied ? 'Copied' : 'Copy link'}</Button><Button kind="quiet" aria-expanded={qr} onClick={() => setQr(!qr)}>{qr ? 'Hide code' : 'QR code'}</Button></div>{qr && <QrCode text={link} />}</Panel>;
}

export function PotPage({ id }: { id: number }) {
  const { api, version, run, busy, step } = useApp(), now = useNow(1000);
  const [pot, setPot] = useState<Pot>(), [missing, setMissing] = useState(false), [link, setLink] = useState<string | null>(null), [mine, setMine] = useState<{ gift: number | null; sum: number | null }>(), [amount, setAmount] = useState(''), [problem, setProblem] = useState(''), [short, setShort] = useState(false);
  const load = useCallback(async () => { const l = await lib(), p = await l.getPot(api.account, id); setPot(p); setLink(p.youOrganise || p.joined ? l.potLink(id) : null); return p; }, [api, id]);
  useEffect(() => { load().catch(() => setMissing(true)); }, [load, version]);
  const waiting = useWaiting(`pot-${id}`);
  useSettled(parse(amount), (cents) => api.kit.ahead(POTS, cents), pot?.status === 'open' && !busy);
  if (!pot) return missing ? <Panel title="Could not open this pot" className="blank"><p>Check the link and your connection, then try again.</p><a className="btn btn-main" href="#pots">See your pots</a></Panel> : <p className="loading" role="status">Loading</p>;
  const p = pot, late = now >= p.deadline, enough = p.people.length >= LEAST, spent = p.checks >= TRIES, payee = who(p.payee, api.account);
  const reveal = async () => { await run('potmine', async () => { const l = await lib(); await openSoon(`pot-${id}`, async () => l.openPot(api.kit, await load()), setMine); }); };
  const act = (what: 'takeBack' | 'cancel' | 'rescue') => run(what, async () => { await (await lib()).act(api.kit, what, id); setMine(undefined); });
  async function give(e: FormEvent) {
    e.preventDefault();
    const cents = parse(amount);
    if (!cents) return setProblem('Enter an amount, like 20 or 12.50.');
    if (await run('give', async (onStep) => { await (await lib()).give(api.kit, id, cents, onStep); return true; })) { setAmount(''); setMine(undefined); setShort(false); }
  }
  const finish = async () => { setShort(false); if ((await run('finish', async (onStep) => (await lib()).finish(api.kit, id, onStep))) === false) setShort(true); };
  const form = (label: string, action: string) => (
    <form className="send" onSubmit={give} noValidate><div className="field"><label htmlFor="gift">{label}</label><input id="gift" className="big-input" value={amount} onChange={(e) => { setAmount(e.target.value); setProblem(''); }} placeholder="$0" inputMode="decimal" autoComplete="off" /></div>
      <div className="chips">{['10', '25', '50', '100'].map((a) => <button key={a} type="button" onClick={() => { setAmount(a); setProblem(''); }}>${a}</button>)}</div>
      {problem && <small className="problem" role="alert">{problem}</small>}<button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'give'}>{busy === 'give' ? step || 'Sealing your gift' : action}</button>{busy === 'give' && <small role="status">This can take a minute.{isGuest(api.account) ? '' : ' Watch for your wallet.'}</small>}</form>
  );
  const finisher = (text: string) => <Button busy={busy === 'finish'} onClick={finish}>{busy === 'finish' ? step || 'Working' : text}</Button>;
  function panel(): [string, ReactNode] {
    if (p.status === 'paid') return ['Paid out', p.youGetIt ? <><p>Everyone who gave is listed here. Only you can open the sum, and not even you can see who gave what.</p>{mine?.sum != null ? <div className="share"><span>You received</span><Secret label="what you received">{format(mine.sum)}</Secret></div> : <Button busy={busy === 'potmine'} onClick={reveal}>See what I received</Button>}</> : <p>{payee} received everything in the pot.</p>];
    if (p.status === 'cancelled') return ['Cancelled', p.joined ? <><p>Nothing was paid. Your whole gift is ready to take back.</p><Button busy={busy === 'takeBack'} onClick={() => act('takeBack')}>Take my gift back</Button></> : <p>Nothing was paid and none of your money is here.</p>];
    if (p.status !== 'open') return [p.status === 'reached' ? 'Goal reached' : 'Almost done', <><p>{p.status === 'reached' ? `The pot is ready for ${payee === 'You' ? 'you' : payee}.` : 'The check started but did not finish.'} Anyone can continue it.</p>{finisher('Continue')}</>];
    if (!p.joined && !late) return ['Give what you like', p.invited || p.youOrganise ? <><p>Nobody sees the amount. You can take it back until the pot is paid out.</p>{form('Your secret gift', 'Give')}</> : <p>Ask for the invite link to this pot.</p>];
    const mayEnd = enough && (p.youOrganise || late) && !spent;
    return [short ? 'Not there yet' : spent ? 'Goal not reached' : enough ? 'Going well' : 'Waiting for people', <>
      <p>{spent ? 'All three tries are used. Everyone can take their gift back.' : short ? 'The pot is below its goal. Nobody can see by how much. Give more or invite someone.' : !enough ? `It needs ${LEAST - p.people.length} more, so that no gift can be worked out.` : mayEnd ? (p.goal ? 'Check whether the goal is reached. Only yes or no becomes public.' : 'Pay it out when you are ready.') : 'The organiser can pay it out. Anyone can once time is up.'}</p>
      {mayEnd && finisher(p.goal ? (p.checks ? `Check again, ${TRIES - p.checks} left` : 'Check the goal') : `Pay ${payee === 'You' ? 'me' : payee}`)}
      {p.joined && !late && !spent && <details className="extra"><summary>Give more</summary>{form('How much more?', 'Give more')}</details>}
      {p.joined && <Button kind="text" busy={busy === 'takeBack'} onClick={() => act('takeBack')}>{busy === 'takeBack' ? 'Returning your gift' : 'Take my gift back'}</Button>}</>];
  }
  const [head, body] = panel();
  return (
    <div className="grid12">
      <section className="plate pot-plate" aria-label="Pot"><div className="plate-top"><span>{p.status === 'open' ? timeLeft(p.deadline - now) : status(p)}</span></div><h1>{p.title}</h1><p>For {payee === 'You' ? 'you' : payee}</p>{p.people.length > 0 && <FaceRow people={p.people} me={api.account} size={38} />}
        <dl><div><dt>Goal</dt><dd>{p.goal ? format(p.goal) : 'Any amount'}</dd></div><div><dt>People</dt><dd>{p.people.length}</dd></div><div><dt>Collected</dt><dd>{mine?.sum != null ? format(mine.sum) : 'Secret'}</dd></div></dl></section>
      <div className="c7 pile"><Panel title={head}>{body}</Panel>{p.status === 'open' && !late && link && <Share link={link} title={p.title} />}</div>
      <div className="c5 pile">
        {p.joined && <Panel title="Your gift">{mine?.gift != null ? <p className="read"><b>{format(mine.gift)}</b>. Only you can see this.</p> : waiting ? <p role="status">Zama is catching up. This opens by itself.</p> : <button type="button" className="pill" disabled={Boolean(busy)} onClick={reveal}>{busy === 'potmine' ? 'Opening' : 'Show my gift'}</button>}</Panel>}
        <Panel title={`${p.people.length} of 30 people`}>{p.people.length ? <ul className="kinds">{p.people.map((a) => <li key={a}><Face address={a} you={a.toLowerCase() === api.account.toLowerCase()} size={32} />{who(a, api.account)}<b>••••</b></li>)}</ul> : <p>Nobody has given yet.</p>}
          {p.youOrganise && (p.status === 'open' || p.status === 'checking') && <Button kind="text" busy={busy === 'cancel'} onClick={() => { if (confirm('Cancel this pot? Everyone can take their gift back.')) void act('cancel'); }}>Cancel pot</Button>}
          {p.status !== 'paid' && p.status !== 'cancelled' && now >= p.deadline + RESCUE && <Button kind="quiet" busy={busy === 'rescue'} onClick={() => act('rescue')}>Unlock everyone&rsquo;s money</Button>}</Panel>
      </div>
      {!p.people.length && p.youOrganise && <p className="app-note"><Icon d={PLUS} size={16} /> Give first, then share the link.</p>}
    </div>
  );
}
