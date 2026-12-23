import { useEffect, useState } from 'react';
import { setName, shorten } from '../lib/book.ts';
import { readPass } from '../lib/pass.ts';
import { useStore } from '../lib/store.tsx';
import { Backdrop, Button } from '../ui/Bits.tsx';
import { Face } from '../ui/Face.tsx';

/** Opens an account from its own link, on a new phone. Nothing is saved until you say so. */
export function Account({ link }: { link: { key: `0x${string}`; name: string } | null }) {
  const { connect, busy, step, error } = useStore(), [address, setAddress] = useState(''), here = readPass();
  useEffect(() => { if (link) import('../lib/sign.ts').then((s) => setAddress(s.addressOf(link.key)), () => {}); }, [link]);
  if (!link) return <Backdrop photo="dinner-wide" tall="dinner-tall" className="screen" first><div><h1>This account link is not complete</h1><p className="lead">Copy the whole link and open it again.</p><div className="actions"><a className="btn btn-light" href="#app">Open Chip In</a></div></div></Backdrop>;
  const same = here && address && here.address.toLowerCase() === address.toLowerCase();
  async function open() {
    if (here && !same && !confirm(`${here.name || 'Another account'} is already on this phone. Opening this one removes it from here. Continue only if you saved its link.`)) return;
    const s = await import('../lib/sign.ts'), p = s.makePass(link!.name, link!.key, true);
    if (p.name) setName(p.address, p.name);
    await connect('pass');
    location.hash = '#app';
  }
  return (
    <Backdrop photo="dinner-wide" tall="dinner-tall" className="screen" first>
      <div>
        {address && <Face address={address} size={84} />}
        <h1>{link.name ? `Welcome back, ${link.name}` : 'Welcome back'}</h1>
        <p className="lead">Open this account only if it is yours{address && <>. It ends in {shorten(address).slice(-4)}</>}.</p>
        {error && !busy && <p className="trouble" role="alert">{error}</p>}
        {busy ? <div className="progress" role="status"><b>{step || 'Opening your account'}</b></div> : <div className="actions"><Button kind="light" disabled={!address} onClick={open}>Open my account</Button><a className="btn btn-glass" href="#home">Not mine</a></div>}
      </div>
    </Backdrop>
  );
}
