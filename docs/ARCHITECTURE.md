# Architecture

## What runs where

| Part | Runs on | Can see |
| --- | --- | --- |
| Web app | Your browser | Your own numbers, after you sign |
| ChipIn, Pots, Faces | BNB Smart Chain testnet | Encrypted handles only |
| Encrypted arithmetic | Zama coprocessor | Ciphertexts only |
| Decryption | Zama key network | Opens a value only for addresses on its access list |
| Hosting | Vercel, static files | No user data beyond ordinary request logs |

## A bill

1. `createBill` stores an encrypted total, a fixed payee and the address of a one-time invite key.
2. `chipIn` checks an EIP-712 signature by the invite key over this bill and this wallet, pulls the limit in cUSDC, and counts it only if the tokens arrived.
3. `splitBill` computes every share at once, and whether the limits cover the total. If they do not, `FHE.select` sets the payment and every share to zero. Nothing is decrypted.
4. It lets each person open their own share, and the people on the bill and the payee open the outcome.
5. `payOut` sends the encrypted payment to the payee first, then returns each person's limit minus their share. A short bill returns everything and looks the same from outside.

## A plan

1. `createPlan` stores two to four places with rising prices, a deadline and a one-time invite key. All of it is public.
2. `answer` checks the invite, then stores one encrypted budget. It can be changed until the group asks.
3. `ask` takes the lowest budget with `FHE.min`, counts the prices it covers with `FHE.ge`, and marks that count for public decryption. It runs once.
4. `confirm` records the count with Zama's proof. Prices only rise, so the count is the best place everyone can afford. Zero means none.

## A pot

`give` adds an encrypted gift to an encrypted sum. With a goal, `check` and `confirm` publish yes or no. `payOut` sends the sum and lets only the payee open it. `takeBack` works until the check starts, and again after cancelling.

## A face

1. The browser crops the photo, removes metadata and shrinks it below 7 KB.
2. It seals name and photo with AES-GCM under a random 128-bit key.
3. `save` stores the sealed bytes as contract code, which is far cheaper than storage slots, and the key as `euint128`.
4. `introduce(billId)` lets everyone on a bill open everyone else's key. Only someone on the bill can call it.
5. Other browsers read the sealed bytes, ask Zama for the key, and open the photo locally.

## Addresses

`web/scripts/prepare.mjs` compiles each contract with fixed settings and derives its CREATE2 address. Changing one character of a contract changes its address. The same step feeds the proof page.

## Joining without a wallet

1. The browser makes a key and keeps it. `pass.ts` answers the app like a wallet would, so contracts and pages are unchanged.
2. `POST /gas` asks the fee wallet for test BNB. It is one Durable Object, so requests are handled in order and counted.
3. The account adds its own test dollars and signs its own transactions. The fee wallet never signs for anyone.
4. After the first limit is sealed, the typed name is saved through Faces, so only people on that bill can read it.
