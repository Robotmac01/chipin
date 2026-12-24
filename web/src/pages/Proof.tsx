import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { shorten } from '../lib/book.ts';
import type { Item, Public } from '../lib/proof.ts';
import { NETWORK } from '../lib/wallet.ts';
import { Tick } from '../ui/Bits.tsx';
import '../app.css';
import '../ui/face.css';

const out = { target: '_blank', rel: 'noopener noreferrer' };
const STATUS = ['Open', 'Settling', 'Settled', 'Cancelled'];
const lib = () => import('../lib/proof.ts');
const Yes = ({ on }: { on: boolean }) => (on ? <b className="can">Can open</b> : <span className="cannot">Cannot</span>);

/** Reads the chain live. It needs no wallet, so anyone can use it, including a judge. */
export function Proof({ id }: { id?: number }) {
  const [code, setCode] = useState<{ name: string; address: string; state: string }[] | 'wait' | 'offline'>('wait');
  const [bill, setBill] = useState<Public>(), [number, setNumber] = useState(id ? String(id) : ''), [trouble, setTrouble] = useState(''), [busy, setBusy] = useState(false);
  const open = useCallback(async (n?: number) => {
    setBusy(true); setTrouble('');
    try {
      const p = await lib(), want = n || (await p.newest());
      if (!want) throw new Error('No bill has been started yet.');
      setNumber(String(want)); setBill(await p.readPublic(want));
    } catch (e) { setBill(undefined); setTrouble((e as Error).constructor === Error ? (e as Error).message : 'The network did not answer. Try again.'); } finally { setBusy(false); }
  }, []);
  useEffect(() => { void lib().then((p) => p.sameCode()).then(setCode, () => setCode('offline')); void open(id); }, [id, open]);
  const go = (e: FormEvent) => { e.preventDefault(); const n = Number(number); if (Number.isSafeInteger(n) && n > 0) void open(n); else setTrouble('Enter a bill number.'); };
  const secret = bill?.items.filter((i) => i.owner) ?? [], leaks = secret.filter((i) => i.everyone || i.others > 0).length;
  const owner = (i: Item) => (i.owner ? shorten(i.owner) : 'People on the bill');
  return (
    <div className="proof">
      <header className="proof-top"><h1>Do not trust us. Check.</h1><p>This page reads BNB Smart Chain testnet and Zama&rsquo;s access list as you look at it. You do not need a wallet.</p></header>
      <section className="panel-box">
        <header><h2>1. The code is the code you can read</h2>{!Array.isArray(code) && <span>{code === 'wait' ? 'Checking' : 'No answer'}</span>}</header>
        <p>Each address is worked out from its contract&rsquo;s code. Change one character and the address changes. Your browser just did that sum again.</p>
        {Array.isArray(code) && <ul className="codes">{code.map((c) => <li key={c.name}><b>{c.name}</b><a className="mono" href={`${NETWORK.explorer}/address/${c.address}`} {...out}>{c.address}</a><span className={c.state === 'Matches' ? 'can' : 'cannot'}>{c.state}</span></li>)}</ul>}
        <p>None of them has an owner, an upgrade or a fee.</p>
      </section>
      <section className="panel-box">
        <header><h2>2. See a bill the way a stranger does</h2><form className="lookup" onSubmit={go}><label htmlFor="n">Bill</label><input id="n" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 9))} inputMode="numeric" autoComplete="off" /><button className="pill pill-main" disabled={busy}>{busy ? 'Reading' : 'Read'}</button></form></header>
        {trouble && <p role="alert">{trouble}</p>}
        {bill && <>
          <dl className="facts"><div><dt>Name</dt><dd>{bill.title}</dd></div><div><dt>Status</dt><dd>{STATUS[bill.status]}</dd></div><div><dt>People</dt><dd>{bill.people}</dd></div><div><dt>Paid to</dt><dd>{shorten(bill.payee)}</dd></div></dl>
          <div className="scroll"><table><thead><tr><th scope="col">Number</th><th scope="col">What is stored</th><th scope="col">Belongs to</th><th scope="col">Owner</th><th scope="col">Organiser</th><th scope="col">Public</th></tr></thead>
            <tbody>{bill.items.map((i) => <tr key={i.what}><th scope="row">{i.what}</th><td className="mono" title={i.handle}>{i.handle.slice(0, 12)}...{i.handle.slice(-6)}</td><td>{owner(i)}</td><td>{i.owner ? <Yes on={i.ownerCan} /> : ''}</td><td><Yes on={i.organiser} /></td><td><Yes on={i.everyone} /></td></tr>)}</tbody></table></div>
          <p className="verdict">{secret.length ? <>{leaks === 0 && <Tick />}{leaks ? `${leaks} of these can be opened by someone other than its owner.` : `${secret.length} private ${secret.length === 1 ? 'number' : 'numbers'}. Only the owner can open each one. Nobody else on the bill can, and neither can the public.`}</> : 'Nobody has set a limit on this bill yet.'}</p>
          <small>An organiser who is also on the bill can open their own numbers. A share opens to its owner after the split. Whether the limits covered the bill is stored as Outcome, and only people on the bill and the payee can open it. The contract can calculate with these numbers but cannot show them.</small>
        </>}
      </section>
      <section className="panel-box"><header><h2>3. Run the private part yourself</h2><a className="pill" href="/#check">Start the check</a></header><p>Your browser makes a throwaway account, encrypts a number and asks the contract to accept it. It sends nothing and costs nothing.</p></section>
    </div>
  );
}
