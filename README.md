# Chip In

Split the bill by what each person can afford. Everyone sets a secret limit, the bill gets paid, and nobody finds out who paid less.

**Live:** https://chipin.mobin-api.workers.dev  
**Demo:** https://www.youtube.com/watch?v=aMFw8dutDE0 (2:17)  
**Pitch:** https://www.youtube.com/watch?v=zBYKayXIDCs (1:20)  
**Track:** BNB Privacy Hackathon, Zama track (Confidential Onchain Finance), BNB Smart Chain testnet

## Check it yourself first

| What | Where |
| --- | --- |
| Read any bill as a stranger, no wallet needed | https://chipin.mobin-api.workers.dev/#proof |
| Run real encryption against the contract, free | https://chipin.mobin-api.workers.dev/#check |
| Contract | [`0xaE8E93802494d64A9816DDE30129C758df674127`](https://testnet.bscscan.com/address/0xaE8E93802494d64A9816DDE30129C758df674127) |

The proof page asks Zama's access list, live, who may open each stored number.

[Bill 1](https://chipin.mobin-api.workers.dev/#proof-1) ran from start to finish on the live site, by three test accounts without a wallet: [created](https://testnet.bscscan.com/tx/0x55e6e87ea23d109d1bee3e08d8ce26ac2c7221f30bb40c21a1f9f6b450c2e67a), then one sealed limit each, [first](https://testnet.bscscan.com/tx/0x49867de1bf3d3e869951ebc3573f46a0fc606eddcb621fc306b7ef529f1f6d08), [second](https://testnet.bscscan.com/tx/0xead748447b976d167e92c370feab2311e8ff273517edc717d4570fb1ab0f8807) and [third](https://testnet.bscscan.com/tx/0xb7794a1da4ff2c1e867395c778d43be017514e697e751fbd342d9c4ccb26554a). Then [the split ran on the encrypted limits](https://testnet.bscscan.com/tx/0xcda45fae4645085d96ca3abc4897d51ef16e53f27f5cb334423e69ed8d71a8c0) and [the bill settled](https://testnet.bscscan.com/tx/0x0a89461795d524011e92a1a6cbd77f8e5c9e5da4e03d1f04acbb2054cd8dcc77).

[Bill 2](https://chipin.mobin-api.workers.dev/#proof-2) was $60 between limits of $40, $10 and $30. After it settled, the person with the $30 limit opened their own share: $25.

[Bill 4](https://chipin.mobin-api.workers.dev/#proof-4) was a full table: $120 between six people with limits of $50, $10, $30, $15, $20 and $40. It was [split](https://testnet.bscscan.com/tx/0x043dd615d10d14cddc767b3b63c81c35306bae9ea8eb693ad269ecaa4ba4a02d) and [settled](https://testnet.bscscan.com/tx/0x80c5c035e8597ff252bc804f5a32a1d31983502cb0c3a680bd943a63abf07b27), and the person with the $40 limit paid $25. [Bill 5](https://chipin.mobin-api.workers.dev/#proof-5) was $100 between limits of only $60. It was [split](https://testnet.bscscan.com/tx/0x4d3d7bddb8dacee266198c43bcce27bbe9cc856dfa9123674eb998425a32a91d) and [settled](https://testnet.bscscan.com/tx/0x2bce315265345c8cb986b9c1a5fd33a918139f5342aae2ff84cf4f7693cec413) the same way, nothing was paid, and the person whose balance was opened had their whole $30 back. In public the two look alike.

A plan for three people was also decided: [created](https://testnet.bscscan.com/tx/0x142d95f221cff035193c81c25a92e0de1217699e7cd1bc4a64d9d13aebe61591), then [compared while sealed](https://testnet.bscscan.com/tx/0xe39b91ad0810065549bdbbbd39b701a1bda21ad0844d5a0a514fcd4d73076dd5) and [confirmed with Zama's proof](https://testnet.bscscan.com/tx/0xe55dfcaee6a3fc11de8921e5b213d3768a9e4014e985f036ab1a18eaa2f69491). The budgets were $50, $25 and $40. All that became public about them is the answer: the $20 place suits everyone.

A 10 minute pot with a $30 goal took three secret gifts: [opened](https://testnet.bscscan.com/tx/0x6b9033f34e319fa127f3406a73ba7eeae6e0cca9f88cdc768bb10dbbee3a94bc), [checked while sealed](https://testnet.bscscan.com/tx/0x8ceb2b3353b1cf60ccc3a4750e4755da916f34318af8ae56790f307ad4607075), [confirmed with Zama's proof](https://testnet.bscscan.com/tx/0x397fd93bcefd3a4a0e0a656fe503a6834936f67a9ea97b0abe489d9ae2e31163) and [paid out](https://testnet.bscscan.com/tx/0xd6f86d42c9f7a25f307d1a00638fa1a673e5129a41de8f9e629cd3d887cc5247). All that became public about the gifts is that the goal was reached.

| ![A bill, started](docs/images/start.jpg) | ![A bill with three sealed limits](docs/images/bill.jpg) | ![A plan, decided](docs/images/plan.jpg) |
| --- | --- | --- |
| A bill, started | Three limits, sealed | A plan, decided |

## For judges: five steps

1. Open [the proof page](https://chipin.mobin-api.workers.dev/#proof). It reads the newest bill and shows who can open what.
2. Open [the app](https://chipin.mobin-api.workers.dev/#app) and type a name. It makes a test account, covers the network fee and adds $500 in test dollars. No wallet needed, or use your own.
3. Start a bill, choose 10 minutes, and open its link in two more browsers or private windows. Type a name in each and set a limit.
4. Split it. The payee gets the exact total and each person gets their change, or everyone gets everything back. Neither waits for a decryption. Reading an amount does, so it can take longer when Zama's test network is behind.
5. Open the proof page again. The limits and shares are still closed.

## The problem

An even split hurts whoever has least, and saying so out loud is embarrassing. A fair split needs everyone's limit. If limits were public, nobody would enter a true one, so the product cannot exist without encryption.

## What is different

[FHESplit](https://github.com/Wagalidoom/ethrome) (ETHRome 2025) also splits costs on Zama. There, one person enters everyone's share, and the payer can open all of them. Encryption hides the result.

In Chip In nobody enters a share. Each person enters only their own limit, and the contract works out every share from limits it cannot read. The organiser and the payee never learn who paid what.

## What it does

| Feature | What stays secret | Code |
| --- | --- | --- |
| Bills | Each limit, each share, and the total from outsiders | [`ChipIn.sol`](contracts/contracts/ChipIn.sol) |
| Plans | Every budget. Only the best place everyone can afford is revealed | [`Plans.sol`](contracts/contracts/Plans.sol) |
| Pots | Every gift, even from the person who receives the money | [`Pots.sol`](contracts/contracts/Pots.sol) |
| Faces | Your name and photo, except from people on your bills | [`Faces.sol`](contracts/contracts/Faces.sol) |
| Send and request | The amount | [`live.ts`](web/src/lib/live.ts) |
| Overview, records | Opened on your device only | [`history.ts`](web/src/lib/history.ts), [`vault.ts`](web/src/lib/vault.ts) |
| Join without a wallet | The key to your test account, which stays in your browser | [`pass.ts`](web/src/lib/pass.ts), [`sign.ts`](web/src/lib/sign.ts), [`purse.js`](proxy/purse.js) |
| Alerts and History | Who joined, by name, and what you signed. Never an amount | [`alerts.ts`](web/src/lib/alerts.ts), [`News.tsx`](web/src/ui/News.tsx) |

## How Zama is used

Encryption is the product here, not an addition to it.

- **The split runs on encrypted numbers.** `_split` in `ChipIn.sol` finds the level where the sum of `min(limit, level)` equals the total, exact to the cent, for up to six people in one transaction.
- **A bill settles without decrypting anything.** Whether the limits cover it stays an encrypted `ebool`. `FHE.select` turns it into the payment and each refund, and both move as cUSDC. A bill that fell short looks the same from outside as one that was paid. Only the people on it and the payee can open the outcome.
- **Plans compare budgets nobody can read.** The contract takes the lowest budget with `FHE.min`, counts the prices it covers with `FHE.ge`, and makes that one count public. The contract accepts it only with Zama's proof (`FHE.checkSignatures`). A plan can be asked once, so nobody can narrow a budget down by repeating it.
- **Pots add up gifts nobody can read.** With a goal, the only public answer is yes or no.
- **Faces use Zama as a key safe.** A photo is sealed with a random AES key on the device. The key is stored as `euint128`, and the access list decides who may open it. No server is involved.
- **Money is cUSDC (ERC-7984),** so balances and transfers are encrypted too.

## How BNB Chain is used

The contracts run on BNB Smart Chain testnet. There is no user database: the site is static files, and everything else is on the chain or on your device. One small Cloudflare object pays network fees for people without a wallet. It never sees a limit, a share or a key. Contract addresses come from CREATE2 over the exact code, so the browser can check that the deployed code is this code. There is no deploy key: the site sends that code to the standard CREATE2 deployer from the first user's wallet.

## Architecture

```mermaid
flowchart LR
  subgraph Device
    A[Limit, gift or photo key] --> B[Encrypt with Zama SDK]
  end
  B --> C[ChipIn, Pots, Faces on BNB testnet]
  C <--> D[cUSDC, ERC-7984]
  C -->|plan result, pot goal| E[Zama key network]
  E -->|signed answer| C
  E -->|only your own numbers| A
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What is finished and what is not

| | State |
| --- | --- |
| Bills contract | Live on BNB testnet |
| Plans, Pots and Faces contracts | Live on BNB testnet since 24 December 2026, each put there by its first user |
| Joining, sealing limits, budgets, gifts and names | Run on the live site by three test accounts |
| A whole bill: split and payout, with nothing decrypted | [Split](https://testnet.bscscan.com/tx/0xcda45fae4645085d96ca3abc4897d51ef16e53f27f5cb334423e69ed8d71a8c0) and [settled](https://testnet.bscscan.com/tx/0x0a89461795d524011e92a1a6cbd77f8e5c9e5da4e03d1f04acbb2054cd8dcc77) on testnet, 24 December 2026 |
| Opening your own numbers | Works on the live site since 25 December 2026 |
| A whole plan | [Compared](https://testnet.bscscan.com/tx/0xe39b91ad0810065549bdbbbd39b701a1bda21ad0844d5a0a514fcd4d73076dd5) and [confirmed](https://testnet.bscscan.com/tx/0xe55dfcaee6a3fc11de8921e5b213d3768a9e4014e985f036ab1a18eaa2f69491) on testnet, 25 December 2026 |
| A whole pot | [Checked](https://testnet.bscscan.com/tx/0x8ceb2b3353b1cf60ccc3a4750e4755da916f34318af8ae56790f307ad4607075), [confirmed](https://testnet.bscscan.com/tx/0x397fd93bcefd3a4a0e0a656fe503a6834936f67a9ea97b0abe489d9ae2e31163) and [paid out](https://testnet.bscscan.com/tx/0xd6f86d42c9f7a25f307d1a00638fa1a673e5129a41de8f9e629cd3d887cc5247) on testnet, 25 December 2026 |
| A private transfer | [Sent](https://testnet.bscscan.com/tx/0x4f6587b3fdd32f3767a63bc9df634db8507bcb9bc0091c6e424a90f3b4d3c163) on testnet, 25 December 2026. The sender's balance fell by the right amount. The receiver's side was not opened |
| A full table of six | [Split](https://testnet.bscscan.com/tx/0x043dd615d10d14cddc767b3b63c81c35306bae9ea8eb693ad269ecaa4ba4a02d) and [settled](https://testnet.bscscan.com/tx/0x80c5c035e8597ff252bc804f5a32a1d31983502cb0c3a680bd943a63abf07b27) on testnet, 25 December 2026 |
| A bill whose limits fall short | [Split](https://testnet.bscscan.com/tx/0x4d3d7bddb8dacee266198c43bcce27bbe9cc856dfa9123674eb998425a32a91d) and [refunded](https://testnet.bscscan.com/tx/0x2bce315265345c8cb986b9c1a5fd33a918139f5342aae2ff84cf4f7693cec413) on testnet, 25 December 2026 |
| Independent audit | None. Test money only |

Known limits are in [SECURITY.md](SECURITY.md).

## Run it

Needs Node 22 or later. There are no keys or settings to add.

```sh
cd contracts && npm ci && npm test
cd ../web && npm ci && npm test && npm run dev
```

## Tests

34 contract tests: random splits against the plain rule, short bills that return every cent, forged and copied invites, false proofs, tokens that block or call back, refunds, rescue, privacy of every value, and Zama's transaction limits. 51 site tests cover the split rule, records, balances known without Zama, a slow privacy network, alerts, backup, photo sealing, accounts without a wallet, and the limits of the fee wallet.

## Layout

```
contracts/contracts/   ChipIn.sol, Plans.sol, Pots.sol, Faces.sol
contracts/test/        contract tests
web/src/lib/           wallet, encryption, proofs, sealing
web/src/pages/         screens
web/scripts/           compiles the contracts and prepares media
proxy/                 the Cloudflare address, which keeps its own copy of the site, and the fee wallet
docs/                  architecture, demo script, submission
```

## Credits

Built by INDUSTRIALIST with AI coding tools. The dashboard layout follows the Sixpence template from [21st.dev](https://21st.dev/@renderloop/components/sixpence-dashboard). Photos from Unsplash, credited on the Terms page. Video photos: [1](https://unsplash.com/photos/qLBhBwQ6r_Q), [2](https://unsplash.com/photos/CAhjZmVk5H4), [3](https://unsplash.com/photos/jlXtAvGx_hg), [4](https://unsplash.com/photos/kge446ogE6U). Its voice is Kokoro, an open AI voice model.

MIT License.
