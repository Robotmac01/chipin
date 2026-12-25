# Security

Chip In has not had an independent audit. Use test money only.

## Guarantees

- Funds leave only to the bill's fixed payee or to the person who locked them.
- No owner, upgrade, pause or fee.
- A split either pays the payee the exact total or returns every cent. The contract makes that choice on encrypted numbers, once per bill.
- Only people on the bill can start a split.
- The payee is paid before refunds. Each refund is independent, so one blocked account cannot trap the rest.
- Limits count only the tokens that arrived.
- In Plans and Pots, the public answer is accepted only with a valid proof from Zama's key network.
- State-changing calls are guarded against reentry.
- Anyone can unlock an unfinished bill three days after its deadline. This also covers a payee who cannot receive.

## Invites

Each bill has a one-time invite key. Joining needs a signature from it tied to the bill, contract, chain and joining wallet, so a copied signature is useless to another wallet. Anyone holding the link can join while there is room, so share it privately. The key sits in the URL fragment, which browsers do not send to servers. The site removes it from the address bar and stores it in the browser.

## What can be inferred

- Everyone on a bill and the payee can open whether it was covered. Outsiders cannot. A bill splits once, so nobody can narrow a limit down by asking again.
- Someone paying above an even share knows somebody paid less, not who.
- If everyone else on a bill colludes, they can work out the remaining share.
- Wrapping public USDC into cUSDC shows the wrapped amount.
- People can enter a lower limit than they can afford. The contract cannot tell.

## Pots

- Gifts are capped so the encrypted sum cannot wrap, and count only when the tokens arrive.
- A pot with a goal cannot pay out without a proven yes. Checks are capped at three.
- The payee learns the sum. If everyone else in a pot colludes with the payee, they can work out the last gift.
- The goal and the list of givers are public.

## Faces

- Sealing is AES-GCM with a fresh key for each save. A changed byte is refused.
- Only someone on a bill can introduce that bill's people, and joining needs a personal invite.
- Taking a photo down cannot erase the chain's history or a copy someone already opened.
- Opened bytes come from other people, so the site shows them only if they are a real WebP or JPEG.

## Plans

Places and prices are public. Budgets stay sealed and each opens only to the person who set it. The result shows which two listed prices the lowest budget falls between, so a list with close prices says more than one with wide gaps. If everyone else in a group shares notes, they can tell that the result came from the remaining person. A plan needs three people, allows four options at most and can be asked once. It holds no money.

## Accounts without a wallet

- The key is made in the browser and stored there. It is sent nowhere and is left out of backups. The only copy is the account link, whose key sits after the `#`, so it never reaches a server. The app removes it from the address bar on opening.
- Whoever has the link has the account, and nobody can recover a lost one. This is for test money only.
- The fee wallet makes its own key inside a Cloudflare Durable Object and has no way to show it. It only sends a fixed small amount of test BNB, at most 6 times a day to one account, 30 for one visitor and 200 in total. Someone could still use up the day's total, and then new people need a wallet until the next day.
- Visitors are counted by a daily hash of their IP address. Only the latest day is kept.
- Accounts it pays for can be linked to it on the public chain. That shows someone joined this way, not what they paid.

## When Zama's test network is behind

Reading a private amount needs Zama's network. On 24 December 2026 new values on BNB testnet were not ready to open for over 30 minutes, with the error `readiness_check_timed_out`. On 25 December they opened within about a minute. It can fall behind again. Joining, gifts and budgets do not wait for it: the contract itself takes nothing you do not have. Amounts this device entered or opened are remembered by their sealed value, so your own balance shows without waiting. They stay on the device: until the tab closes with a wallet, or in the browser for a Chip In account, whose key is there too. When the exact figure is not certain the page says "At least". Numbers open by themselves when they are ready. Since 24 December 2026 a bill also settles without waiting: the payment and the refunds are chosen while still encrypted. If the second step is interrupted, an open bill page finishes it by itself for a Chip In account, and anyone can finish it. A plan's decision and a pot's goal still need Zama's answer. Three days after a deadline everyone can take their money back.

## Website

`web/vercel.json` sets a strict content security policy, HSTS, framing denial and no referrer. No analytics, cookies or third-party scripts. Bill names are always shown as text.

## Checks run

- 34 contract tests, including random splits against the plain rule, hostile tokens, forged invites and false proofs
- Six people on one bill: exact shares, closed to each other, no seventh seat, and inside Zama's per-transaction limits
- Solhint: no errors. `npm audit`: no known issues in the packages the site ships. The tools used to build and test have open advisories, mostly through `solc` and Hardhat. `solc` stays at 0.8.27 because the contract addresses depend on it
- Slither on all four contracts. It could not read OpenZeppelin's EIP-712 name and version helpers. Its findings were reviewed and judged false alarms or intended behaviour. The most serious label, reentrancy in `Pots.give`, is blocked by `nonReentrant`. `Plans` holds no money and calls only Zama's own contracts

## Not checked yet

On BNB Smart Chain testnet: the receiver opening a private transfer. Creating, joining, sealing, naming, [splitting](https://testnet.bscscan.com/tx/0xcda45fae4645085d96ca3abc4897d51ef16e53f27f5cb334423e69ed8d71a8c0) and [settling a bill](https://testnet.bscscan.com/tx/0x0a89461795d524011e92a1a6cbd77f8e5c9e5da4e03d1f04acbb2054cd8dcc77) have been run on the live site, and so have [deciding a plan](https://testnet.bscscan.com/tx/0xe55dfcaee6a3fc11de8921e5b213d3768a9e4014e985f036ab1a18eaa2f69491), [a full table of six](https://testnet.bscscan.com/tx/0x80c5c035e8597ff252bc804f5a32a1d31983502cb0c3a680bd943a63abf07b27), [a bill that falls short](https://testnet.bscscan.com/tx/0x2bce315265345c8cb986b9c1a5fd33a918139f5342aae2ff84cf4f7693cec413), [paying out a pot](https://testnet.bscscan.com/tx/0xd6f86d42c9f7a25f307d1a00638fa1a673e5129a41de8f9e629cd3d887cc5247) and [sending a private transfer](https://testnet.bscscan.com/tx/0x4f6587b3fdd32f3767a63bc9df634db8507bcb9bc0091c6e424a90f3b4d3c163).
