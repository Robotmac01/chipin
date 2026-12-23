import { type FormEvent, useState } from 'react';
import { format, parse } from '../lib/money.ts';
import { useApp } from '../lib/store.tsx';
import { Button, QrCode } from '../ui/Bits.tsx';
import { Panel } from '../ui/Shell.tsx';

/** Everything sits after the # in the link, which browsers never send to a server. */
export const askLink = (to: string, cents: number, note: string) => `${location.origin}/#send-${to}-${cents}-${encodeURIComponent(note).replaceAll('-', '%2D')}`;
export function readNote(text = '') { try { return decodeURIComponent(text).replace(/[\p{C}]/gu, '').slice(0, 60); } catch { return ''; } }

export function Request() {
  const { api } = useApp();
  const [amount, setAmount] = useState(''), [note, setNote] = useState(''), [link, setLink] = useState(''), [problem, setProblem] = useState(''), [copied, setCopied] = useState(false);
  const cents = parse(amount), text = `Please send ${cents ? format(cents) : ''}${note.trim() ? ` for ${note.trim()}` : ''} on Chip In.`;
  const make = (e: FormEvent) => { e.preventDefault(); if (!cents) return setProblem('Enter an amount, like 20 or 12.50.'); setProblem(''); setCopied(false); setLink(askLink(api.account, cents, note.trim())); };
  return (
    <div className="grid12">
      <div className="c7"><Panel title="Ask for money"><form className="send" onSubmit={make} onChange={() => setLink('')} noValidate>
        <div className="field"><label htmlFor="ask">Amount</label><input id="ask" className="big-input" value={amount} onChange={(e) => { setAmount(e.target.value); setProblem(''); }} placeholder="$0" inputMode="decimal" autoComplete="off" /></div>
        <div className="field"><label htmlFor="for">What for?</label><input id="for" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="Taxi on Friday" autoComplete="off" /></div>
        {problem && <small className="problem" role="alert">{problem}</small>}
        <button className="btn btn-main">Make a link</button></form></Panel></div>
      <div className="c5"><Panel title={link ? 'Share it' : 'How it works'}>{link ? <div className="request"><QrCode text={link} /><div className="actions">
        {typeof navigator.share === 'function' ? <Button onClick={() => { navigator.share({ text, url: link }).catch(() => {}); }}>Share</Button> : <a className="btn btn-main" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        <Button kind="quiet" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => prompt('Copy this link', link))}>{copied ? 'Copied' : 'Copy link'}</Button></div></div> : <p>Your friend opens the link or scans the code, checks it, and pays. The request is only in the link. The payment is encrypted on the chain.</p>}</Panel></div>
    </div>
  );
}
