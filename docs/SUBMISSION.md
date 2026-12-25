# Submission

BNB Privacy Hackathon on HackQuest, Zama track. Closes 15 January 2027, 23:59 UTC.

| Asked for | Where |
| --- | --- |
| Confidentiality essential to the use case | README, "The problem" and "How Zama is used" |
| Working BSC testnet deployment | ChipIn `0xaE8E93802494d64A9816DDE30129C758df674127`, Plans `0xd53E4b2a35789D259f95340f234b9b7a87c8Fbd8`, Pots `0xc35Da1712969985c99ea31C8F62C5b490284E4Ab`, Faces `0x67aaF6985EdDE6b9997A0B9418611c4370671869` |
| Live web app | https://chipin.mobin-api.workers.dev |
| Contract and frontend code | `contracts/`, `web/` |
| Documentation | README, `docs/`, `SECURITY.md` |
| Three minute video | https://www.youtube.com/watch?v=aMFw8dutDE0, 2:17, words in `docs/DEMO-SCRIPT.md` |
| Pitch video | https://www.youtube.com/watch?v=zBYKayXIDCs, 1:20 |
| X post or article | https://x.com/metaversemavin/status/2136382556153008518 |

| Judged on | Our answer |
| --- | --- |
| Use case | Friends on different incomes share costs every week |
| Confidentiality design | Nothing about a bill is decrypted in public, not even whether it was covered. Access list checked in public on the proof page |
| Functionality | Plans, bills, pots, private photos, transfers, requests, records |
| User experience | Plain words, works on phones, invite by link or QR |
| Mainnet readiness | No owner, no upgrade, fixed addresses, rescue path, 33 contract tests. An audit comes first |

## Before submitting

- [x] Run a whole bill between three accounts: [split](https://testnet.bscscan.com/tx/0xcda45fae4645085d96ca3abc4897d51ef16e53f27f5cb334423e69ed8d71a8c0) and [settled](https://testnet.bscscan.com/tx/0x0a89461795d524011e92a1a6cbd77f8e5c9e5da4e03d1f04acbb2054cd8dcc77)
- [x] Decide a plan between three accounts: [compared](https://testnet.bscscan.com/tx/0xe39b91ad0810065549bdbbbd39b701a1bda21ad0844d5a0a514fcd4d73076dd5) and [confirmed](https://testnet.bscscan.com/tx/0xe55dfcaee6a3fc11de8921e5b213d3768a9e4014e985f036ab1a18eaa2f69491)
- [x] Create a plan, save a face and start a pot, so all contracts are live
- [x] Upload the video and add the link to the README
- [x] Publish the X post
- [x] Make this repository public
