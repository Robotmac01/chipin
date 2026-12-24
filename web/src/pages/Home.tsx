import { type FormEvent, useEffect, useState } from 'react';
import { setDraft } from '../lib/book.ts';
import { Backdrop } from '../ui/Bits.tsx';
import './home.css';

export const OCCASIONS = [
  { id: 'dinner', name: 'Dinner', title: 'Dinner', line: 'One table, one card, six budgets' },
  { id: 'rent', name: 'Rent and bills', title: 'Rent', line: 'Housemates on different pay' },
  { id: 'trip', name: 'Trips', title: 'Trip', line: 'Fuel, rooms and food for the group' },
  { id: 'celebration', name: 'Celebrations', title: 'Celebration', line: 'A gift or a party, without the awkward maths' },
];

// The page can be used before the app arrives, so keep an amount typed early.
const early = typeof document === 'undefined' ? '' : (document.getElementById('total') as HTMLInputElement | null)?.value ?? '';

/** Starts a real bill with the amount already filled in. */
function Begin() {
  const [amount, setAmount] = useState('');
  useEffect(() => { if (early) setAmount(early); }, []);
  const go = (e: FormEvent) => { e.preventDefault(); if (amount.trim()) setDraft({ title: '', amount: amount.trim(), payee: '' }); location.hash = '#new'; };
  return (
    <form className="begin" onSubmit={go}>
      <label htmlFor="total">How much is the bill?</label>
      <div><span aria-hidden="true">$</span><input id="total" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" inputMode="decimal" autoComplete="off" /><button className="btn btn-main">Split it</button></div>
    </form>
  );
}

export const FAQ: [string, string][] = [
  ['What if someone sets a low limit on purpose?', 'They pay less and nobody knows it was them. Chip In is for people who trust each other.'],
  ['When does my money move?', 'Your limit is held when you join. When the bill is split, your share is paid and the rest returns to you.'],
  ['What if we fall short?', 'Nothing is paid and everyone gets their full limit back. Only people on the bill can see that it fell short.'],
  ['Why at least three people?', 'With two, you could work out the other limit by subtraction.'],
  ['Can friends tell someone paid less?', 'Anyone paying more than an even share can tell that somebody paid less. They cannot tell who.'],
  ['What do I need?', 'Just a name. Chip In makes you a test account, covers the network fee and gives you test dollars. If you have a wallet, such as MetaMask or Rabby, you can use that instead.'],
];

export function Questions({ items }: { items: [string, string][] }) {
  return <div className="faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>;
}

export function Home() {
  return (
    <>
      <Backdrop photo="hero" tall="hero-tall" className="hero" first>
        <div className="hero-copy">
          <h1>Split the bill by what each of you can afford</h1>
          <p>Everyone sets a private limit. The bill gets paid. Nobody finds out who paid less.</p>
          <Begin />
        </div>
      </Backdrop>

      <section className="wrap say">
        <h2>Someone at the table just got paid. Someone is still waiting.</h2>
        <p>An even split treats them the same. Chip In asks each person, in private, for the most they can manage.</p>
      </section>

      <section className="wrap way" id="how">
        <h2>How it works</h2>
        <ol>
          <li><h3>Create the bill</h3><p>Add the total and who gets paid, then share the link.</p></li>
          <li><h3>Everyone sets a limit</h3><p>It is encrypted before it leaves their phone.</p></li>
          <li><h3>The bill gets paid</h3><p>Each person pays their share. The rest of their limit goes straight back.</p></li>
        </ol>
      </section>

      <Backdrop photo="meal-wide" tall="meal-tall" className="story">
        <h2>Nobody at the table knows who paid less</h2>
        <dl>
          <div><dt>Your friends see</dt><dd>Who joined, the total, and that it was paid.</dd></div>
          <div><dt>Only you see</dt><dd>Your limit and what you paid. Not even we can open them.</dd></div>
        </dl>
        <a href="#security">How you are protected</a>
      </Backdrop>

      <section className="wrap block">
        <h2>What are you splitting?</h2>
        <ul className="kinds-list">{OCCASIONS.map((o) => <li key={o.id}><a href={`#new-${o.id}`}><b>{o.name}</b><span>{o.line}</span></a></li>)}</ul>
      </section>

      <section className="wrap duo block more">
        <h2>More than one bill</h2>
        <ul><li><h3>Plans</h3><p>Find a place everyone can afford before you go. Each person seals a budget. Only the place is revealed.</p><a className="more-link" href="#newplan">Find a place</a></li><li><h3>Pots</h3><p>Collect for a gift. Everyone gives what they like and nobody sees who gave what.</p><a className="more-link" href="#newpot">Start a pot</a></li><li><h3>Faces</h3><p>See who is at the table. Your photo opens only for people on your bills.</p><a className="more-link" href="#me">Add your photo</a></li><li><h3>Requests</h3><p>Send a link or a code. Your friend pays, and the amount stays between you.</p><a className="more-link" href="#send-ask">Ask for money</a></li></ul>
      </section>

      <section className="wrap block prove">
        <div><h2>You can check all of this yourself</h2><p>Pick any bill on BNB testnet. See what the public sees, and who is allowed to open each number.</p><a className="btn btn-main" href="#proof">See the proof</a></div>
        <dl><div><dt>Owner of the contracts</dt><dd>None</dd></div><div><dt>Fee</dt><dd>None</dd></div><div><dt>Where money can go</dt><dd>The payee, or back to you</dd></div></dl>
      </section>

      <section className="wrap duo block">
        <h2>Questions</h2>
        <div><Questions items={FAQ.slice(0, 5)} /><a className="more-link" href="#help">More help</a></div>
      </section>

      <Backdrop photo="trip-wide" tall="trip-tall" className="end"><h2>Someone has to start the bill</h2><a className="btn btn-light" href="#new">Start a bill</a></Backdrop>
    </>
  );
}
