import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useBills } from '../lib/bills.ts';
import { faceOf, useFace } from '../lib/cache.ts';
import { FACES } from '../gen/contract.ts';
import { picture } from '../lib/seal.ts';
import { isGuest, readPass } from '../lib/pass.ts';
import { useApp } from '../lib/store.tsx';
import { NETWORK } from '../lib/wallet.ts';
import { Tick } from '../ui/Bits.tsx';
import { Face, useTable } from '../ui/Face.tsx';
import { Keep } from '../ui/Keep.tsx';
import { Panel } from '../ui/Shell.tsx';

/** Paints the sealed bytes, read from the chain, exactly as a stranger would find them. */
function Noise({ bytes }: { bytes: Uint8Array }) {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const side = Math.min(48, Math.floor(Math.sqrt(bytes.length))), c = at.current!.getContext('2d')!;
    at.current!.width = at.current!.height = side;
    const image = c.createImageData(side, side);
    for (let i = 0; i < side * side; i++) image.data.set([bytes[i], bytes[i], bytes[i], 255], i * 4);
    c.putImageData(image, 0, 0);
  }, [bytes]);
  return <canvas ref={at} role="img" aria-label="Your sealed photo, which looks like noise" />;
}

export function Me() {
  const { api, run, busy, step } = useApp(), { bills } = useBills(), saved = useFace(api.account), { table, show } = useTable([]);
  const [name, setName] = useState(''), [photo, setPhoto] = useState<Uint8Array>(), [problem, setProblem] = useState(''), [noise, setNoise] = useState<Uint8Array | null>(null);
  useEffect(() => { setName((n) => n || saved?.name || (isGuest(api.account) && readPass()?.name) || ''); }, [saved?.name]);
  useEffect(() => { import('../lib/faces.ts').then((f) => f.strangerSees(api.account)).then(setNoise, () => {}); }, [api.account, saved?.key]);
  const mine = (bills ?? []).filter((b) => b.status !== 'cancelled' && (b.joined || b.youOrganise)).slice(0, 10), locked = !saved && table.ready.length > 0;

  async function choose(file?: File) {
    if (!file) return;
    setProblem('');
    try { setPhoto(await (await import('../lib/photo.ts')).shrink(file)); } catch (e) { setProblem((e as Error).message); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    let bytes = photo;
    // Changing only the name keeps the photo you already have.
    if (!bytes && saved?.photo) bytes = Uint8Array.from(atob(faceOf(api.account)!.photo.split(',')[1]), (c) => c.charCodeAt(0));
    if (!bytes) return setProblem('Choose a photo first.');
    if (!name.trim()) return setProblem('Add the name your friends know.');
    if (await run('face', async (onStep) => { await (await import('../lib/faces.ts')).save(api.kit, name, bytes!, mine.map((b) => b.id), onStep); return true; })) setPhoto(undefined);
  }
  return (
    <div className="grid12">
      <div className="c7 pile">
        {isGuest(api.account) && <Keep />}
        <Panel title="Your photo">
          {locked ? <><p>You already have a photo. Open it here{isGuest(api.account) ? '.' : ' with one signature.'}</p><div className="actions"><button type="button" className="pill pill-main" disabled={Boolean(busy)} onClick={() => run('faces', show)}>{busy === 'faces' ? 'Opening' : 'Open my photo'}</button></div></> : (
            <form className="send" onSubmit={submit} noValidate>
              <div className="portrait">{photo ? <img className="ava" src={picture(photo)} width={112} height={112} alt="Your new photo" /> : <Face address={api.account} you size={112} />}
                <div><label className="pill">{photo || saved?.photo ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" className="sr" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} /></label><small>Shrunk and sealed on this device</small></div></div>
              <div className="field"><label htmlFor="my-name">Name</label><input id="my-name" value={name} maxLength={24} onChange={(e) => { setName(e.target.value); setProblem(''); }} placeholder="What friends call you" autoComplete="nickname" /></div>
              {problem && <small className="problem" role="alert">{problem}</small>}
              <button className="btn btn-main" disabled={Boolean(busy)} aria-busy={busy === 'face'}>{busy === 'face' ? step || 'Saving' : saved ? 'Save changes' : 'Save my photo'}</button>
              {busy === 'face' && <small role="status">This can take a minute. Keep this page open{isGuest(api.account) ? '.' : ' and watch for your wallet.'}</small>}
            </form>)}
        </Panel>
        {saved && <Panel title="Take it down"><p>Removes your photo from now on. Anyone who already opened it may have kept a copy.</p><button type="button" className="pill" disabled={Boolean(busy)} onClick={() => { if (confirm('Take your photo down?')) void run('unface', async () => (await import('../lib/faces.ts')).remove(api.kit)); }}>{busy === 'unface' ? 'Removing' : 'Remove'}</button></Panel>}
      </div>
      <div className="c5 pile">
        {saved?.photo && noise && <Panel title="One photo, two views"><div className="two-views"><figure><Face address={api.account} you size={112} /><figcaption>People on your bills</figcaption></figure><figure><Noise bytes={noise} /><figcaption>Everyone else</figcaption></figure></div></Panel>}
        <Panel title="Who can see it"><ul className="ticks-list"><li><Tick />People on your bills, once you share a table</li><li><Tick />Nobody else, including us</li><li><Tick />Friends see your name and photo in place of your address</li></ul>
          {mine.length > 0 && !saved && <p>Saving shows it to people on {mine.length === 1 ? 'your bill' : `your ${mine.length} latest bills`} at once.</p>}
          <p><a className="more-link" href={`${NETWORK.explorer}/address/${FACES}`} target="_blank" rel="noopener noreferrer">See what is stored</a></p></Panel>
      </div>
    </div>
  );
}
