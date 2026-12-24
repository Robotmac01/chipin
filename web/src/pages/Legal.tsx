import type { ReactNode } from 'react';
import { MAX_CHECKS } from '../lib/types.ts';
import { NETWORK } from '../lib/wallet.ts';
import { Backdrop } from '../ui/Bits.tsx';
import { FAQ, Questions } from './Home.tsx';

const X = <a href="https://x.com/metaversemavin" target="_blank" rel="noopener noreferrer">@metaversemavin on X</a>;
const LINKS = [['help', 'Help'], ['security', 'Security'], ['privacy', 'Privacy'], ['cookies', 'Cookies'], ['terms', 'Terms'], ['accessibility', 'Accessibility']];

function Doc({ id, title, lead, dated = false, children }: { id: string; title: string; lead: string; dated?: boolean; children: ReactNode }) {
  return (
    <div className="doc">
      <nav aria-label="Information">{LINKS.map(([to, name]) => <a key={to} href={`#${to}`} aria-current={to === id ? 'page' : undefined}>{name}</a>)}</nav>
      <article className="prose"><h1>{title}</h1><p className="lead">{lead}</p>{dated && <p className="note">Last updated 23 December 2026</p>}{children}</article>
    </div>
  );
}

export function Help() {
  return (
    <Doc id="help" title="Help" lead="Set up once, then split in under a minute.">
      <h2>Get started</h2>
      <ol className="numbered">
        <li>Type your name. Chip In makes you a test account and covers the network fee. That is all you need.</li>
        <li>To use your own wallet instead, install MetaMask, Rabby or another wallet that lets you add test networks.</li>
        <li>Get free test BNB from the <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noopener noreferrer">BNB Chain faucet</a>. It pays the network fees.</li>
        <li>Open Chip In inside your wallet and connect.</li>
        <li>On Overview, choose Add $500 to get test dollars.</li>
      </ol>
      <h2>Common questions</h2>
      <Questions items={FAQ} />
      <h2>Fix a problem</h2>
      <Questions items={[
        ['How do I know my account?', 'It has the name you typed, its own picture and its own address. Tap your picture at the top to see all three.'],
        ['How do I get back into my account?', 'Open Chip In in the same browser and choose Continue. For another phone, or in case you lose this one, tap your picture and save your account link. Opening that link opens the account. Nobody can recover an account without it, including us.'],
        ['I am not offered an account', 'Chip In could not cover network fees at that moment. Try later, or connect a wallet.'],
        ['My wallet is not found', 'Phone browsers cannot see your wallet. Open Chip In from the browser inside your wallet app.'],
        ['My wallet does not change network', `Add it yourself in your wallet's network settings. Network ${NETWORK.name}, RPC ${NETWORK.rpc}, chain ID ${NETWORK.id}, symbol ${NETWORK.symbol}.`],
        ['My invite link does not work', 'Open the full link, including everything after the # sign. If it still fails, ask the organiser for a new copy.'],
        ['A payment is stuck', 'Open the bill and choose Continue. Anyone on the bill can finish a split that was interrupted.'],
        ['Alerts do not arrive', 'Turn on alerts under More, then keep Chip In open in a tab. Some wallet browsers and iPhones do not allow them. History shows everything you missed when you come back.'],
        ['I changed phone or browser', 'In Settings on the old one, choose Save a backup. On the new one, choose Restore. Bills and money are on the chain, so only names, invite links and regular bills need this.'],
        ['I cannot see a friend\'s photo', 'Open a bill you are both on and choose Introduce everyone. One person does it for the whole table.'],
        ['The organiser disappeared', 'After the deadline anyone can split the bill. Three days later anyone can unlock it so that each person takes their money back.'],
      ]} />
      <p><a className="more-link" href="#check">Check your connection</a></p>
      <h2>Contact</h2>
      <p>Message {X}. Never share your recovery phrase with anyone, including us.</p>
    </Doc>
  );
}

export function Security() {
  return (
    <Doc id="security" title="How you are protected" lead="What keeps your money safe, what stays private, and what people can still see.">
      <h2>Stay safe</h2>
      <ul>
        <li>We never ask for your recovery phrase or private key.</li>
        <li>Read each request in your wallet before you approve it.</li>
        <li>Share invite links only with people on the bill.</li>
      </ul>
      <h2>Your money</h2>
      <ul>
        <li>It can go to the person being paid, or back to you. There is no other way out.</li>
        <li>Nobody can freeze a bill, change the rules or take a fee.</li>
        <li>You can leave with everything until the split starts.</li>
        <li>If a bill is abandoned, anyone can unlock it three days after the deadline.</li>
        <li>Refunds are separate, so one person's wallet problem cannot hold up anyone else.</li>
      </ul>
      <h2>Your privacy</h2>
      <ul>
        <li>Your limit is encrypted on your device and never opened to work out the split.</li>
        <li>Only one answer becomes public: whether the bill is covered. It is proven before any money moves.</li>
        <li>In a plan, only the place that suits everyone becomes public. Budgets are never opened, and a plan can be asked once.</li>
        <li>In a pot, nobody can see a single gift, not even the person who receives the money.</li>
        <li>Your photo is locked with a key that only people on your bills can open.</li>
        <li>A bill can be tried {MAX_CHECKS} times, so nobody can learn limits by trying again and again.</li>
      </ul>
      <h2>What people can still learn</h2>
      <ul>
        <li>An account made without a wallet is only as safe as the browser it lives in. Use it for test money only.</li>
        <li>Wallet addresses, bill names, payees and times are public.</li>
        <li>Everyone on a bill can see its total.</li>
        <li>If you pay more than an even share, you know somebody paid less, but not who.</li>
        <li>If everyone else on a bill compares notes, they can work out your share.</li>
        <li>A plan&rsquo;s places and prices are public. The result shows that somebody&rsquo;s budget is below the next price up, but not whose.</li>
        <li>A pot&rsquo;s goal and the list of people who gave are public.</li>
        <li>Someone who has opened your photo can keep a copy.</li>
        <li>Adding test dollars shows the amount added.</li>
      </ul>
      <h2>What we rely on</h2>
      <p>Zama for encryption, BNB Smart Chain, the cUSDC token and your wallet. Chip In has not had an independent audit. Use test money only.</p>
      <h2>Report a problem</h2>
      <p>Found a weakness? Message {X} before sharing it publicly.</p>
    </Doc>
  );
}

export function Privacy() {
  return (
    <Doc id="privacy" title="Privacy policy" lead="No accounts, no tracking, no ads. We do not ask for your name, email or phone number." dated>
      <h2>What stays on your device</h2>
      <p>Invites, names you give friends, recent payees, regular bills, transaction links and notifications are saved in your browser. Amounts you enter or open are kept too, so you do not wait for them twice. With a wallet they go when you close the tab. With a Chip In account they stay in this browser until you choose Clear. A backup you save is a plain file that holds your invite links, so keep it private. Alerts show the bill name and never an amount. We cannot see them. See the <a href="#cookies">cookie policy</a>.</p>
      <h2>What goes on the blockchain</h2>
      <p>Your wallet address, bill names, payees, plans with their places and prices, and times are public and permanent. We cannot edit or delete them, so keep private details out of names. Limits, budgets, shares, totals and private transfers are stored encrypted. A private transfer still shows both addresses. If you add a photo, it is sealed on your device before it is stored there. People on your bills can open it. Taking it down stops new people, but a sealed copy stays in the chain&rsquo;s history.</p>
      <h2>Who handles your connection</h2>
      <ul>
        <li><b>Vercel</b> hosts this site and may log your IP address and browser type to deliver and protect it.</li>
        <li><b>Cloudflare</b> serves the site you are reading and may log the same details. When we cover a network fee, it counts requests with a daily code made from your IP address, and keeps the latest day only.</li>
        <li><b>BNB Smart Chain</b> receives the requests that load bills and send payments, including your IP address.</li>
        <li><b>Zama</b> receives encrypted values and requests to open your own numbers, including your IP address. Its public keys are downloaded from Amazon Web Services.</li>
        <li><b>Your wallet provider</b> has its own privacy policy.</li>
      </ul>
      <p>These companies may process data outside your country.</p>
      <h2>What we never do</h2>
      <p>We do not sell data, build profiles or share anything with advertisers.</p>
      <h2>Your choices</h2>
      <p>Choose Clear in Settings to remove everything saved on your device. Disconnect your wallet at any time. To ask about your data, message {X}.</p>
      <h2>Children</h2>
      <p>Chip In is for people aged 18 and over.</p>
      <h2>Changes</h2>
      <p>If this policy changes, the new version and its date will appear here.</p>
    </Doc>
  );
}

export function Cookies() {
  return (
    <Doc id="cookies" title="Cookie policy" lead="Chip In sets no cookies, so there is no banner to accept." dated>
      <h2>What we save instead</h2>
      <p>A few items are kept in your browser's storage. They are needed for features you use and are never sent to us.</p>
      <div className="scroll"><table>
        <thead><tr><th scope="col">Item</th><th scope="col">Why</th></tr></thead>
        <tbody>
          <tr><th scope="row">Invites</th><td>Lets you join and share bills</td></tr>
          <tr><th scope="row">Photos</th><td>Keeps names and photos you have opened, so they show at once</td></tr>
          <tr><th scope="row">Names</th><td>Shows friends by name instead of address</td></tr>
          <tr><th scope="row">Recent payees</th><td>Saves typing an address again</td></tr>
          <tr><th scope="row">Regular bills</th><td>Starts rent and other repeat bills quickly, including the total you saved</td></tr>
          <tr><th scope="row">Notifications</th><td>Keeps your history of who joined, what was paid and when you signed in, and remembers if you turned alerts off</td></tr>
          <tr><th scope="row">Transactions</th><td>Links to your own transactions on BscScan, without amounts</td></tr>
          <tr><th scope="row">Theme</th><td>Remembers light or dark</td></tr>
          <tr><th scope="row">First steps</th><td>Remembers that you added test dollars</td></tr>
          <tr><th scope="row">Your account</th><td>If you joined without a wallet, the key to your test account. It never leaves this browser unless you save its link</td></tr>
          <tr><th scope="row">Wallet choice</th><td>Reconnects the wallet you used last</td></tr>
          <tr><th scope="row">Signed out</th><td>Remembers that you disconnected your wallet</td></tr>
          <tr><th scope="row">Encryption keys and permits</th><td>Lets you open your own numbers without signing every time</td></tr>
        </tbody>
      </table></div>
      <p>They stay until you choose Clear in Settings or clear your browser data. Clearing them removes saved invites, so finish open bills first.</p>
      <h2>Other sites</h2>
      <p>Links to WhatsApp, Google Calendar and other sites open only when you choose them. Those sites may set their own cookies.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc id="terms" title="Terms of use" lead="By using Chip In you agree to these terms." dated>
      <h2>What Chip In is</h2>
      <p>A tool for splitting a bill between people who know each other. It runs on a test network. It is not a bank, wallet or payment company, and it never holds your keys. If you join without a wallet, the key to your account is made and kept in your browser.</p>
      <h2>Test money only</h2>
      <p>Test dollars have no value. Do not send real funds to any address shown here. We cannot recover them.</p>
      <h2>Your part</h2>
      <ul>
        <li>Be 18 or over and follow the law where you live.</li>
        <li>Keep your wallet and recovery phrase safe. If you use a Chip In account, keep its link private. Anyone who has it can use the account.</li>
        <li>Check who gets paid before you join. A paid bill cannot be reversed.</li>
        <li>Do not use Chip In to deceive, harass or launder money.</li>
      </ul>
      <h2>No guarantees</h2>
      <p>Chip In is provided as it is. It has not been independently audited, may have faults, and may change or stop. As far as the law allows, we are not responsible for losses from using it.</p>
      <h2>Ownership</h2>
      <p>The Chip In name and design belong to INDUSTRIALIST. The code is open under the MIT License. Photos are by Alex Haney, Moses Malik Roldan, Annie Spratt, Romain Gal, Queensland Australia, Apartment Life, Adam Thomas and Christian Agbede on Unsplash. The people in them do not endorse Chip In.</p>
      <h2>Contact</h2>
      <p>Message {X}.</p>
    </Doc>
  );
}

export function Accessibility() {
  return (
    <Doc id="accessibility" title="Accessibility" lead="Everyone at the table should be able to pay.">
      <h2>What we do</h2>
      <ul>
        <li>Every action works with a keyboard.</li>
        <li>Buttons, fields and results are labelled for screen readers.</li>
        <li>Color is never the only sign of a problem.</li>
        <li>Motion stops if your device asks for less of it.</li>
        <li>Pages work at 200 percent zoom and on small phones.</li>
      </ul>
      <h2>Known limits</h2>
      <p>Your wallet app controls its own approval screens. We have not had an outside accessibility review.</p>
      <h2>Tell us</h2>
      <p>If something blocks you, message {X}.</p>
    </Doc>
  );
}

export function NotFound() {
  return (
    <Backdrop photo="trip-wide" tall="trip-tall" className="screen" first>
      <div><h1>This page has wandered off</h1><p className="lead">The link may be old or missing a piece.</p><div className="actions"><a className="btn btn-light" href="/#home">Go home</a><a className="btn btn-glass" href="/#proof">See the proof</a></div></div>
    </Backdrop>
  );
}
