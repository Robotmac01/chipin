import { useState } from 'react';
import { shorten } from '../lib/book.ts';
import { markKept, passLink, readPass } from '../lib/pass.ts';
import { Button, QrCode } from './Bits.tsx';
import { Face } from './Face.tsx';
import { Panel } from './Shell.tsx';
import './helpers.css';

/** For an account made here. The link is the only way back in from another phone. */
export function Keep({ brief = false }: { brief?: boolean }) {
  const [pass, setPass] = useState(readPass), [open, setOpen] = useState(!brief), [qr, setQr] = useState(false), [done, setDone] = useState(''), [number, setNumber] = useState(false);
  if (!pass) return null;
  const link = passLink(pass), kept = (what: string) => { markKept(); setPass(readPass()); setDone(what); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); } catch { prompt('Copy your account link', link); } kept('Copied. Paste it somewhere only you can see.'); };
  const file = () => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([`Chip In account for ${pass.name}\n\nOpen this link to get back into your account. Never share it.\n\n${link}\n`], { type: 'text/plain' })); a.href = url; a.download = 'chip-in-account.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); kept('Saved to your downloads.'); };
  return (
    <Panel title={brief ? 'Keep your account' : 'Your account'} className={pass.kept ? '' : 'keep'}>
      {!brief && <div className="this-is"><Face address={pass.address} you size={56} /><span><b>{pass.name || 'You'}</b><small className="mono">{shorten(pass.address)}</small></span><button type="button" className="pill" onClick={() => navigator.clipboard?.writeText(pass.address).then(() => setNumber(true), () => prompt('Copy your address', pass.address))}>{number ? 'Copied' : 'Copy address'}</button></div>}
      <p>{pass.kept ? 'Its link is saved. Open it on any phone to use this account there.' : 'Your account lives in this browser. Save its link and you can open it on any phone, even if you lose this one.'}</p>
      {open ? <>
        <div className="actions"><Button onClick={copy}>Copy link</Button><Button kind="quiet" onClick={file}>Save as a file</Button><Button kind="quiet" aria-expanded={qr} onClick={() => { setQr(!qr); if (!qr) kept(''); }}>{qr ? 'Hide code' : 'QR code'}</Button></div>
        {qr && <QrCode text={link} />}{done && <p role="status">{done}</p>}
        <small>This is not an invite. Anyone who has it can use your account.</small>
      </> : <div className="actions"><Button onClick={() => setOpen(true)}>Save my account</Button></div>}
    </Panel>
  );
}
