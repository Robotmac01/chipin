import { type FormEvent, useState } from 'react';
import { useBills } from '../lib/bills.ts';
import { nameOf, shorten } from '../lib/book.ts';
import { friends } from '../lib/history.ts';
import { MAX_TOTAL, format, parse } from '../lib/money.ts';
import { isGuest } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { NETWORK } from '../lib/wallet.ts';
import { Button, Tick } from '../ui/Bits.tsx';
import { Panel } from '../ui/Shell.tsx';
import { Face } from '../ui/Face.tsx';
import { Request, readNote } from './Request.tsx';

export function Send({ to, cents, note }: { to?: string; cents?: string; note?: string }) {
  const [ask, setAsk] = useState(to === 'ask');
  return <><div className="seg send-seg" role="group" aria-label="Choose"><button type="button" aria-pressed={!ask} onClick={() => setAsk(false)}>Send</button><button type="button" aria-pressed={ask} onClick={() => setAsk(true)}>Request</button></div>{ask ? <Request /> : <Pay to={to} cents={Number(cents) || 0} note={readNote(note)} />}</>;
}

/** Pays a friend back. The address is public, the amount is not. */
function Pay({ to: first = '', cents: asked, note }: { to?: string; cents: number; note: string }) {
  const { api, run, busy } = useApp(), { bills } = useBills();
  const [to, setTo] = useState(/^0x[0-9a-fA-F]{40}$/.test(first) ? first : ''), [amount, setAmount] = useState(Number.isSafeInteger(asked) && asked > 0 && asked <= MAX_TOTAL ? String(asked / 100) : ''), [problem, setProblem] = useState(''), [done, setDone] = useState<string>();
  const known = friends(bills ?? []).slice(0, 6);
  async function go(e: FormEvent) {
    e.preventDefault();
    const cents = parse(amount);
    if (!/^0x[0-9a-fA-F]{40}$/.test(to.trim())) return setProblem('Enter a full wallet address.');
    if (!cents) return setProblem('Enter an amount, like 20 or 12.50.');
    setProblem('');
    const hash = await run('send', () => api.send(to.trim(), cents));
    if (hash) { setDone(hash); setAmount(''); }
  }
  if (done) return <Panel title="Sent" className="blank"><p>{nameOf(to) || shorten(to)} can open the amount. Nobody else can.</p><div className="actions"><a className="btn btn-main" href={`${NETWORK.explorer}/tx/${done}`} target="_blank" rel="noopener noreferrer">See what the public sees</a><Button kind="quiet" onClick={() => setDone(undefined)}>Send more</Button></div></Panel>;
  return (
    <div className="grid12">
      <div className="c7"><Panel title="Send test dollars">
        <form className="send" onSubmit={go} noValidate>
          {asked > 0 && <div className="photo-note"><Face address={to} size={44} /><span><b>{format(asked)}</b>{note && ` for ${note}`}, asked for by {nameOf(first) || shorten(first)}. Only pay if you know who sent the link.</span></div>}
          {known.length > 0 && <div className="chips" role="group" aria-label="People">{known.map((f) => <button key={f.address} type="button" aria-pressed={f.address.toLowerCase() === to.toLowerCase()} onClick={() => { setTo(f.address); setProblem(''); }}>{nameOf(f.address) || shorten(f.address)}</button>)}</div>}
          <div className="field"><label htmlFor="to">Wallet address</label><input id="to" value={to} onChange={(e) => { setTo(e.target.value); setProblem(''); }} placeholder="0x" autoComplete="off" spellCheck={false} /></div>
          <div className="field"><label htmlFor="much">Amount</label><input id="much" className="big-input" value={amount} onChange={(e) => { setAmount(e.target.value); setProblem(''); }} placeholder="$0" inputMode="decimal" autoComplete="off" /></div>
          {problem && <small className="problem" role="alert">{problem}</small>}
          <button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'send'}>{busy === 'send' ? 'Sealing the amount' : 'Send'}</button>
          {busy === 'send' && <small role="status">This can take a minute.{!isGuest(api.account) && ' Watch for your wallet.'}</small>}
        </form>
      </Panel></div>
      <div className="c5"><Panel title="Who can see it"><ul className="ticks-list"><li><Tick />Your friend can open the amount</li><li><Tick />You can open the amount</li><li><Tick />Everyone else sees two addresses and no amount</li></ul></Panel></div>
    </div>
  );
}
