import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNow } from '../lib/bills.ts';
import { nameOf, setDraft, shorten } from '../lib/book.ts';
import { timeLeft } from '../lib/look.ts';
import { MAX_TOTAL, format, parse } from '../lib/money.ts';
import type { Option, Plan } from '../lib/plans.ts';
import { useApp } from '../lib/store.tsx';
import { Button, QrCode } from '../ui/Bits.tsx';
import { Face, FaceRow, useTable } from '../ui/Face.tsx';
import { Icon, Panel } from '../ui/Shell.tsx';
import './plans.css';

const lib = () => import('../lib/plans.ts');
const LEAST = 3, MOST = 10, LOCK = 'M8 11V8.500a4 4 0 0 1 8 0V11M6.500 11h11v8.500h-11z';
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function said(p: Plan) {
  if (p.status === 'decided') return p.pick ? p.options[p.pick - 1].name : 'Nothing suited everyone';
  if (p.status === 'cancelled') return 'Cancelled';
  if (p.status === 'checking') return 'Almost decided';
  if (!p.joined && p.invited) return 'You are invited';
  const need = LEAST - p.people.length;
  return need > 0 ? `${need} more ${need === 1 ? 'person' : 'people'} needed` : 'Ready to decide';
}

/** Everything you can start, in one place. */
export function Start() {
  const rows = [
    ['newplan', 'Find a place', 'Before you go. See what everyone can afford, without asking.', 'M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM9.500 10l1.800 1.800 3.200-3.300'],
    ['new', 'Split a bill', 'Everyone sets a secret limit and pays a fair share.', 'M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9.500 8.500h5M9.500 12.500h5'],
    ['newpot', 'Start a pot', 'Collect for a gift. Nobody sees who gave what.', 'M5 10h14v7a3.500 3.500 0 0 1-3.500 3.500h-7A3.500 3.500 0 0 1 5 17zM3.500 10h17'],
    ['send', 'Send or request', 'The amount stays between the two of you.', 'M20 4 3.500 10.500l7 3 3 7zM10.500 13.500 20 4'],
  ];
  return <ul className="start-list">{rows.map(([to, name, line, d]) => <li key={to}><a href={`#${to}`}><i><Icon d={d} size={24} /></i><span><b>{name}</b><small>{line}</small></span></a></li>)}</ul>;
}

export function Plans() {
  const { api, version } = useApp(), now = useNow(30_000), [plans, setPlans] = useState<Plan[]>(), [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; lib().then((l) => l.listPlans(api.account)).then((p) => { if (on) { setPlans(p); setFailed(false); } }, () => on && setFailed(true)); return () => { on = false; }; }, [api, version]);
  if (failed && !plans) return <p role="alert" className="app-note"><b>Could not load your plans.</b> Check your connection and reload.</p>;
  if (!plans) return <div className="ghosts" role="status"><span className="sr">Loading</span><i /><i /></div>;
  if (!plans.length) return <Panel title="Where can we all afford to go?" className="blank"><p>List a few places. Everyone seals the most they can spend. You learn the best place that works for all of you, and nothing about anyone&rsquo;s budget.</p><a className="btn btn-main" href="#newplan">Find a place</a></Panel>;
  return <Panel title={`${plans.length} ${plans.length === 1 ? 'plan' : 'plans'}`} className="flush"><ul className="lines">{plans.map((p) => <li key={p.id}><a href={`#plan-${p.id}`}><i className={`dot ${p.status === 'decided' ? 'is-good' : p.status === 'open' ? 'is-hot' : ''}`} aria-hidden="true" /><span><b>{p.title}</b><small>{said(p)}{p.status === 'open' && `. ${timeLeft(p.deadline - now)}`}</small></span><FaceRow people={p.people} me={api.account} size={30} max={4} /></a></li>)}</ul></Panel>;
}

/** The options, set like a menu. */
function Menu({ options, reach, pick }: { options: Option[]; reach?: number | null; pick?: number }) {
  return <ol className="menu-card">{options.map((o, i) => {
    const chosen = pick === i + 1, out = pick !== undefined && i + 1 > pick, mine = pick === undefined && reach != null && reach >= o.price;
    return <li key={`${o.name}-${i}`} className={chosen ? 'is-chosen' : out ? 'is-out' : mine ? 'is-mine' : ''}><b>{o.name}</b><i aria-hidden="true" /><span>{format(o.price)}</span>{chosen ? <small>The one for all of you</small> : out ? <small>Out of reach for someone</small> : null}</li>;
  })}</ol>;
}

const WHEN = [[3600, '1 hour'], [86400, '1 day'], [259200, '3 days'], [604800, '1 week']] as const;
export function NewPlan() {
  const { api, run, busy, step } = useApp();
  const [title, setTitle] = useState(''), [rows, setRows] = useState([{ name: '', price: '' }, { name: '', price: '' }]), [time, setTime] = useState<number>(86400), [problem, setProblem] = useState('');
  const set = (i: number, change: Partial<{ name: string; price: string }>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...change } : r)));
  const listed = rows.map((r) => ({ name: r.name.trim(), price: parse(r.price) ?? 0 })), shown = listed.filter((o) => o.name && o.price).sort((a, b) => a.price - b.price);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const size = (s: string) => new TextEncoder().encode(s).length;
    if (!title.trim() || size(title.trim()) > 60) return setProblem('Give the plan a name, up to 60 characters.');
    if (listed.some((o) => !o.name || !o.price)) return setProblem('Every place needs a name and a price for one person.');
    if (listed.some((o) => size(o.name) > 40)) return setProblem('Keep each place under 40 characters.');
    if (listed.some((o) => o.price > MAX_TOTAL)) return setProblem('Prices go up to $100,000.');
    if (new Set(listed.map((o) => o.price)).size < listed.length) return setProblem('Give each place a different price.');
    const id = await run('newplan', async (onStep) => (await lib()).createPlan(api.kit, { title: title.trim(), options: listed, window: time }, onStep));
    if (id) location.hash = `#plan-${id}`;
  }
  return (
    <div className="new-grid">
      <form className="new" onSubmit={submit} onChange={() => setProblem('')} noValidate>
        <div className="field"><label htmlFor="plan-title">What is the plan?</label><input id="plan-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Friday dinner" maxLength={60} autoComplete="off" /></div>
        <fieldset className="places"><legend>Places, and the price for one person</legend>
          {rows.map((r, i) => <div key={i}><input aria-label={`Place ${i + 1}`} value={r.name} onChange={(e) => set(i, { name: e.target.value })} placeholder={['Somewhere simple', 'Somewhere nice', 'Somewhere special', 'One more'][i]} maxLength={40} autoComplete="off" /><input aria-label={`Price for one person at place ${i + 1}`} value={r.price} onChange={(e) => set(i, { price: e.target.value })} placeholder="$0" inputMode="decimal" autoComplete="off" />{rows.length > 2 && <button type="button" aria-label={`Remove place ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Icon d="M6 6l12 12M18 6 6 18" size={18} /></button>}</div>)}
          {rows.length < 4 && <button type="button" className="pill" onClick={() => setRows([...rows, { name: '', price: '' }])}>Add a place</button>}
        </fieldset>
        <fieldset><legend>Answers close in</legend><div className="chips times">{WHEN.map(([v, label]) => <button key={v} type="button" aria-pressed={time === v} onClick={() => setTime(v)}>{label}</button>)}</div></fieldset>
        {problem && <small className="problem" role="alert">{problem}</small>}
        <button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'newplan'}>{busy === 'newplan' ? step || 'Creating' : 'Create plan'}</button>
        <small>Places and prices are public. Budgets never are.</small>
      </form>
      <aside className="preview plan-preview" aria-label="Preview"><h2>{title.trim() || 'Your plan'}</h2>{shown.length ? <Menu options={shown} /> : <p>Your places appear here, cheapest first.</p>}</aside>
    </div>
  );
}

/** Who is at the table. Each lock is a budget that nobody can open. */
function RoundTable({ plan, me, fresh, busy }: { plan: Plan; me: string; fresh: boolean; busy: boolean }) {
  const { people, status, pick, options } = plan, open = status === 'open';
  const seats = open ? Math.min(MOST, Math.max(LEAST, people.length + 1)) : people.length, chosen = options[pick - 1];
  return (
    <div className={`round ${status === 'checking' || busy ? 'is-thinking' : ''} ${fresh ? 'is-fresh' : ''}`}>
      <div className="round-top">{status === 'decided'
        ? <div key="answer" className="round-answer">{chosen ? <><small>Everyone can afford</small><strong>{chosen.name}</strong><b>{format(chosen.price)} each</b></> : <><strong>Nothing here suits everyone</strong><small>Nobody can see whose budget it was</small></>}</div>
        : status === 'cancelled' ? <strong>Cancelled</strong>
          : <div><strong>{people.length}</strong><small>{busy || status === 'checking' ? 'Comparing while sealed' : people.length === 1 ? 'budget sealed' : 'budgets sealed'}</small></div>}</div>
      <ul aria-label="At the table">{Array.from({ length: seats }, (_, i) => {
        const turn = (i / seats) * 2 * Math.PI - Math.PI / 2, who = people[i], at = { left: `${50 + 41 * Math.cos(turn)}%`, top: `${50 + 41 * Math.sin(turn)}%`, '--i': i } as React.CSSProperties;
        return who
          ? <li key={who} style={at}><Face address={who} you={same(who, me)} size={56} /><i><Icon d={LOCK} size={14} /></i><span>{same(who, me) ? 'You' : nameOf(who) || shorten(who).slice(0, 6)}</span></li>
          : <li key={`free-${i}`} className="is-free" style={at}><em aria-hidden="true" /><span>Free</span></li>;
      })}</ul>
    </div>
  );
}

function Invite({ link, title }: { link: string; title: string }) {
  const [copied, setCopied] = useState(false), [qr, setQr] = useState(false), text = `Where can we all afford to go? Seal your budget for "${title}". Nobody will see it.`;
  return <Panel title="Invite the others"><div className="actions">
    {typeof navigator.share === 'function' ? <Button onClick={() => { navigator.share({ text, url: link }).catch(() => {}); }}>Share</Button> : <a className="btn btn-main" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
    <Button kind="quiet" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => prompt('Copy this link', link))}>{copied ? 'Copied' : 'Copy link'}</Button><Button kind="quiet" aria-expanded={qr} onClick={() => setQr(!qr)}>{qr ? 'Hide code' : 'QR code'}</Button></div>{qr && <QrCode text={link} />}</Panel>;
}

export function PlanPage({ id }: { id: number }) {
  const { api, version, run, busy, step } = useApp(), now = useNow(1000);
  const [plan, setPlan] = useState<Plan>(), [missing, setMissing] = useState(false), [link, setLink] = useState<string | null>(null), [amount, setAmount] = useState(''), [mine, setMine] = useState<number | null>(null), [problem, setProblem] = useState(''), [fresh, setFresh] = useState(false);
  const before = useRef<string>(undefined);
  const load = useCallback(async () => {
    const l = await lib(), p = await l.getPlan(api.account, id);
    // Only play the reveal for people who were here when it happened.
    if (p.status === 'decided' && before.current && before.current !== 'decided') setFresh(true);
    before.current = p.status;
    setPlan(p); setLink(p.youOrganise || p.joined ? l.planLink(id) : null);
  }, [api, id]);
  useEffect(() => { load().catch(() => setMissing(true)); }, [load, version]);
  useTable(plan?.people ?? []);
  if (!plan) return missing ? <Panel title="Could not open this plan" className="blank"><p>Check the link and your connection, then try again.</p><a className="btn btn-main" href="#plans">See your plans</a></Panel> : <p className="loading" role="status">Loading</p>;
  const p = plan, late = now >= p.deadline, open = p.status === 'open', enough = p.people.length >= LEAST, typed = parse(amount), chosen = p.options[p.pick - 1];
  async function seal(e: FormEvent) {
    e.preventDefault();
    if (typed === null || typed > MAX_TOTAL) return setProblem('Enter an amount, like 20 or 12.50.');
    if (await run('seal', async (onStep) => { await (await lib()).answer(api.kit, id, typed, onStep); await load(); return true; })) { setMine(typed); setAmount(''); }
  }
  const decide = () => run('decide', async (onStep) => { await (await lib()).decide(api.kit, id, onStep); await load(); });
  const form = (label: string, action: string) => (
    <form className="send" onSubmit={seal} noValidate><div className="field"><label htmlFor="budget">{label}</label><input id="budget" className="big-input" value={amount} onChange={(e) => { setAmount(e.target.value); setProblem(''); }} placeholder="$0" inputMode="decimal" autoComplete="off" /><small>It is encrypted before it leaves this device. No money moves.</small></div>
      {problem && <small className="problem" role="alert">{problem}</small>}<button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'seal'}>{busy === 'seal' ? step || 'Sealing' : action}</button></form>
  );
  return (
    <div className="grid12">
      <section className="c7 plan-stage" aria-label="The table"><header><h1>{p.title}</h1><span>{open ? timeLeft(p.deadline - now) : said(p) === p.title ? 'Decided' : p.status === 'decided' ? 'Decided' : said(p)}</span></header><RoundTable plan={p} me={api.account} fresh={fresh} busy={busy === 'decide'} />
        {(open || p.status === 'checking') && enough && (p.youOrganise || late || p.status === 'checking') && <Button kind="light" busy={busy === 'decide'} onClick={decide}>{busy === 'decide' ? step || 'Working' : p.status === 'checking' ? 'Continue' : 'Find our place'}</Button>}
        {chosen && <a className="btn btn-light" href="#new" onClick={() => setDraft({ title: p.title, amount: ((chosen.price * p.people.length) / 100).toFixed(2), payee: '' })}>Start the bill for {p.people.length}</a>}
        {p.status === 'decided' && !chosen && <a className="btn btn-light" href="#newplan">Try other places</a>}
      </section>
      <div className="c5 pile">
        <Panel title="The list" end={<small>For one person</small>}><Menu options={p.options} reach={typed ?? mine} pick={p.status === 'decided' ? p.pick : undefined} />{open && (typed ?? mine) != null && <p className="menu-note">The marks show what fits your budget. Only you see them.</p>}</Panel>
        {open && !late && !p.joined && <Panel title="Your budget">{p.invited || p.youOrganise ? form('The most you can spend', 'Seal my budget') : <p>Ask for the invite link to this plan.</p>}</Panel>}
        {open && p.joined && <Panel title="Your budget is sealed"><p>{!enough ? `It needs ${LEAST - p.people.length} more, so that nobody can be worked out.` : p.youOrganise ? 'Decide now, or wait for more people. You can only ask once.' : 'The organiser can decide now. Anyone can once time is up.'}</p>{mine != null ? <p className="read"><b>{format(mine)}</b>. Only you can see this.</p> : <button type="button" className="pill" disabled={Boolean(busy)} onClick={() => run('mybudget', async () => setMine(await (await lib()).myBudget(api.kit, id)))}>{busy === 'mybudget' ? 'Opening' : 'Show my budget'}</button>}
          {!late && <details className="extra"><summary>Change it</summary>{form('The most you can spend', 'Seal the new budget')}</details>}</Panel>}
        {open && late && !enough && <Panel title="Not enough answers"><p>Fewer than three people answered in time, so nothing can be decided.</p><a className="btn btn-quiet" href="#newplan">Start again</a></Panel>}
        {open && !late && link && <Invite link={link} title={p.title} />}
        {p.status === 'decided' && <Panel title="What this tells people"><p>{chosen ? p.pick === p.options.length ? 'Everyone can manage the dearest place. Nothing more can be learned.' : `Somebody\u2019s budget is below ${format(p.options[p.pick].price)}. Nobody can see whose, or how far below.` : `Somebody\u2019s budget is below ${format(p.options[0].price)}. Nobody can see whose.`}</p></Panel>}
        {open && p.youOrganise && <Button kind="text" busy={busy === 'cancelplan'} onClick={() => { if (confirm('Cancel this plan?')) void run('cancelplan', async () => { await (await lib()).cancel(api.kit, id); await load(); }); }}>Cancel plan</Button>}
      </div>
    </div>
  );
}
