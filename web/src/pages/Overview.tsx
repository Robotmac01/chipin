import { useWaiting } from '../lib/typing.ts';
import { type ReactNode, useMemo, useState } from 'react';
import { load } from '../lib/alerts.ts';
import { useBills, useNow } from '../lib/bills.ts';
import { funded, markFunded, nameOf, regulars, setDraft, shorten } from '../lib/book.ts';
import { friends, kinds, locked, months, week } from '../lib/history.ts';
import { timeLeft } from '../lib/look.ts';
import { format } from '../lib/money.ts';
import { isGuest, readPass } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import type { Bill } from '../lib/types.ts';
import { closeVault, openVault, useVault } from '../lib/vault.ts';
import { Tick } from '../ui/Bits.tsx';
import { Keep } from '../ui/Keep.tsx';
import { NewsLine } from '../ui/News.tsx';
import { Face, useTable } from '../ui/Face.tsx';
import { Icon, PLUS, Panel } from '../ui/Shell.tsx';
import { Faces, needsYou, next } from './Bills.tsx';
import { PotLines, usePots } from './Pots.tsx';

/** The first four things to do. It gives way to your numbers once a bill is paid. */
function FirstSteps({ bills, hasMoney, onFund, busy }: { bills: Bill[]; hasMoney: boolean; onFund: () => void; busy: boolean }) {
  const mine = bills.filter((b) => b.youOrganise), latest = mine.find((b) => b.status === 'open') ?? mine[0];
  const steps: [string, string, boolean, ReactNode][] = [
    ['Get test dollars', isGuest() ? 'Free. It takes a few seconds.' : 'Free. Your wallet asks you to confirm a few times.', hasMoney || bills.some((b) => b.joined), <button type="button" className="pill pill-main" onClick={onFund} disabled={busy}>{busy ? 'Adding' : 'Add $500'}</button>],
    ['Start a bill', 'Name it, add the total and who gets paid.', mine.length > 0, <a className="pill pill-main" href="#new">Start</a>],
    ['Fill three seats', 'Three people is the fewest that keeps a limit secret.', bills.some((b) => b.people.length >= 3), latest && <a className="pill pill-main" href={`#bill-${latest.id}`}>Invite</a>],
    ['Split it', 'Everyone pays what they can. The payee gets it all.', false, latest && <a className="pill pill-main" href={`#bill-${latest.id}`}>Open</a>],
  ];
  const at = steps.findIndex(([, , done]) => !done);
  return <Panel title="Your first bill" end={<small>{at} of 4 done</small>}><ol className="todo">{steps.map(([name, note, done, action], i) => <li key={name} className={done ? 'is-done' : i === at ? 'is-now' : ''}><i>{done ? <Tick /> : i + 1}</i><span><b>{name}</b>{i === at && <small>{note}</small>}</span>{i === at && action}</li>)}</ol></Panel>;
}

/** Bills that need you, stacked. Tapping one brings it forward. */
function Stack({ bills, now }: { bills: Bill[]; now: number }) {
  const [front, setFront] = useState<number>();
  const some = bills.slice(0, 3), top = some.find((b) => b.id === front) ?? some[0];
  if (!top) return <Panel title="Next up" className="blank"><p>Nothing needs you right now.</p><a className="pill" href="#new"><Icon d={PLUS} size={16} />Start a bill</a></Panel>;
  const order = [...some.filter((b) => b !== top).reverse(), top];
  return (
    <Panel title="Next up" end={bills.length > 1 ? <small>{bills.length} need you</small> : undefined}>
      <div className="stack" style={{ '--n': order.length - 1 } as React.CSSProperties}>{order.map((b, i) => {
        const tone = `tone-${some.indexOf(b)}`, place = { '--i': i } as React.CSSProperties;
        return b === top
          ? <a key={b.id} className={`slip is-front ${tone}`} style={place} href={`#bill-${b.id}`}><span><b>{b.title}</b><em>{b.status === 'open' ? timeLeft(b.deadline - now) : 'Now'}</em></span><p>{next(b)[0]}</p><span><Faces bill={b} empty={b.status === 'open'} /></span></a>
          : <button key={b.id} type="button" className={`slip ${tone}`} style={place} onClick={() => setFront(b.id)}><span><b>{b.title}</b><em>{b.status === 'open' ? timeLeft(b.deadline - now) : 'Now'}</em></span></button>;
      })}</div>
      <a className="pill pill-main wide" href={`#bill-${top.id}`}>{next(top)[2]}</a>
    </Panel>
  );
}

const TONES = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
export function Overview() {
  const { api, run, busy, step } = useApp(), { bills, failed } = useBills(), now = useNow(), vault = useVault(api.account);
  const [at, setAt] = useState(5), { pots } = usePots(), pals = useMemo(() => friends(bills ?? []), [bills]);
  useTable(pals.map((f) => f.address).slice(0, 60));
  const waiting = useWaiting('vault'), whole = vault && !vault.part ? vault : null;
  const flow = useMemo(() => (whole ? months(whole.rows) : []), [whole]), types = useMemo(() => (whole ? kinds(whole.rows) : []), [whole]);
  if (!bills) return failed ? <p role="alert" className="app-note"><b>Could not load your bills.</b> Check your connection and reload.</p> : <div className="grid12"><div className="ghost c8" /><div className="ghost c4" /><div className="ghost c7" /><div className="ghost c5" /></div>;
  const settled = bills.some((b) => b.status === 'paid' && b.joined), news = load(api.account).items.slice(0, 5), days = week(bills, new Date(now * 1000)), saved = regulars();
  const show = () => run('vault', () => openVault(api, bills));
  const fund = () => run('money', async (onStep) => { onStep('Confirm in your wallet'); await api.addTestMoney(); markFunded(api.account); if (vault || isGuest()) void openVault(api, bills).catch(() => {}); });
  const top = Math.max(1, ...flow.map((m) => Math.max(m.paid, m.even))), month = flow[at], paid = types.reduce((n, t) => n + t.paid, 0);
  const cover = (what: string) => <div className="covered"><Icon d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" /><p>{what}</p><button type="button" className="pill" onClick={show} disabled={Boolean(busy)}>{busy === 'vault' ? 'Opening' : 'Show my numbers'}</button></div>;
  return (
    <div className="grid12">
      {isGuest(api.account) && !readPass()?.kept && <Keep brief />}
      <section className="plate c8" aria-label="Your money">
        <div className="plate-top"><h2>Available to spend</h2><div>
          <a className="pill on-plate solid" href="#new"><Icon d={PLUS} size={16} />Start a bill</a><a className="pill on-plate" href="#send">Send</a><button type="button" className="pill on-plate" onClick={fund} disabled={Boolean(busy)}>{busy === 'money' ? 'Adding' : 'Add $500'}</button></div></div>
        <p className="figure">{vault ? <>{vault.least && <small>At least</small>}<sup>$</sup>{format(vault.balance).slice(1)}</> : <span aria-label="Hidden">••••••</span>}</p>
        <dl><div><dt>Held in open bills</dt><dd>{whole ? format(locked(whole.rows)) : '••••'}</dd></div><div><dt>Paid so far</dt><dd>{whole ? format(paid) : '••••'}</dd></div><div><dt>Bills settled</dt><dd>{bills.filter((b) => b.status === 'paid' && b.joined).length}</dd></div></dl>
        {waiting ? <p className="eye-note" role="status">{vault ? 'Zama is catching up. The rest opens here by itself.' : 'Zama is catching up. Your balance opens here by itself.'}</p> : null}
        {(!waiting || vault) && <button type="button" className="eye" onClick={() => (vault ? closeVault() : show())} disabled={Boolean(busy)}>{busy === 'vault' ? isGuest() ? 'Opening' : 'Sign once in your wallet' : busy === 'money' ? step || 'Adding test dollars' : vault ? 'Hide balance' : 'Show balance'}</button>}
      </section>
      <div className="c4"><Stack bills={needsYou(bills)} now={now} /></div>

      <div className="c7">{settled ? <Panel title="What you paid" end={whole && <span className="key"><i style={{ background: 'var(--c1)' }} />Your share<i style={{ background: 'var(--c4)' }} />Even split</span>}>
        {whole ? <>
          <p className="read"><b>{format(month.paid)}</b> in {month.name}. {month.even ? month.paid < month.even ? `Friends covered ${format(month.even - month.paid)} for you.` : month.paid > month.even ? `You covered ${format(month.paid - month.even)} for friends.` : 'The same as an even split.' : 'No bills closed.'}</p>
          <div className="bars" role="group" aria-label="Months">{flow.map((m, i) => <button key={m.key} type="button" aria-pressed={i === at} onClick={() => setAt(i)} aria-label={`${m.name}, you paid ${format(m.paid)}, even split ${format(m.even)}`}><span><i style={{ height: `${(m.paid / top) * 100}%` }} /><i style={{ height: `${(m.even / top) * 100}%` }} /></span>{m.name}</button>)}</div></>
          : cover('Your payments are encrypted on BNB Chain. Open them here with one signature.')}
      </Panel> : <FirstSteps bills={bills} hasMoney={funded(api.account) || Boolean(vault?.balance)} onFund={fund} busy={busy === 'money'} />}</div>
      <div className="c5">{settled ? <Panel title="Where it went" end={whole && <b>{format(paid)}</b>}>
        {whole ? <><div className="split-bar" aria-hidden="true">{types.map((t, i) => t.paid > 0 && <i key={t.id} style={{ flexGrow: t.paid, background: TONES[i] }} />)}</div>
          <ul className="kinds">{types.map((t, i) => <li key={t.id}><i style={{ background: TONES[i] }} />{t.name}<b>{format(t.paid)}</b></li>)}</ul></> : cover('Grouped by the name of each bill, on this device.')}
      </Panel> : <Panel title="How it stays private" end={<a href="#proof">See proof</a>}><ul className="kinds">{['Your limit is encrypted on this device', 'The split is worked out while encrypted', 'Only you can open your share'].map((t, i) => <li key={t}><i style={{ background: TONES[i] }} />{t}</li>)}</ul></Panel>}</div>

      <div className="c7"><Panel title="Latest" className="flush" end={<a href="#activity">History</a>}>{news.length ? <ul className="lines">{news.map((n) => <NewsLine key={n.key} a={n} now={now} fresh={!n.read} />)}</ul> : <p className="app-note">When a friend joins or a bill is paid, it shows here.</p>}</Panel></div>
      <div className="c5"><Panel title="Closing this week" end={<small>{days.reduce((n, d) => n + d.bills.length, 0) || 'None'}</small>}>
        <ol className="week">{days.map((d, i) => <li key={i} className={i ? '' : 'is-today'}><small>{d.date.toLocaleDateString('en', { weekday: 'short' })}</small><b>{d.date.getDate()}</b><i className={d.bills.length ? 'has' : ''} /></li>)}</ol>
        <ul className="due">{days.flatMap((d) => d.bills).slice(0, 3).map((b) => <li key={b.id}><a href={`#bill-${b.id}`}>{b.title}</a><span>{timeLeft(b.deadline - now)}</span></li>)}</ul>
        {saved.length > 0 && <><h3>Regular bills</h3><ul className="due">{saved.slice(0, 3).map((r) => <li key={r.title}><a href="#new" onClick={() => setDraft(r)}>{r.title}</a><span>Start again</span></li>)}</ul></>}
      </Panel></div>

      <div className="c7"><Panel title="Pots" className="flush" end={pots?.length ? <a href="#pots">All pots</a> : undefined}>{pots?.length ? <PotLines pots={pots.slice(0, 3)} now={now} me={api.account} /> : <div className="app-note pile"><p>Collect for a gift. Nobody sees who gave what.</p><div><a className="pill" href="#newpot"><Icon d={PLUS} size={16} />Start a pot</a></div></div>}</Panel></div>
      <div className="c5"><Panel title="Your people" end={<a href="#people">All people</a>}><div className="who"><a href="#me"><Face address={api.account} you size={56} /><span>You</span></a>{pals.slice(0, 7).map((f) => <a key={f.address} href={`#send-${f.address}`} aria-label={`Send money to ${nameOf(f.address) || shorten(f.address)}`}><Face address={f.address} size={56} /><span>{nameOf(f.address) || f.address.slice(0, 6)}</span></a>)}</div></Panel></div>
    </div>
  );
}
