// Covers network fees for people who join without a wallet. Test network only.
// The purse makes its own key the first time it runs. The key never leaves this object and nobody has seen it.
import { DurableObject } from 'cloudflare:workers';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const RPCS = ['https://bsc-testnet.bnbchain.org', 'https://bsc-testnet-rpc.publicnode.com'];
export const LIMITS = { address: 6, visitor: 30, everyone: 200 };
// Enough for a whole evening: joining, a bill, a photo. The price follows the network, up to a fixed most.
const GAS = 9_000_000n, MOST = 10n ** 16n;

const hex = (n) => `0x${n.toString(16)}`;
async function ask(method, params) {
  let last;
  for (const url of RPCS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(8000) });
      const { result, error } = await r.json();
      if (error) throw new Error(error.message);
      return result;
    } catch (e) { last = e; }
  }
  throw last;
}
const answer = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export class Purse extends DurableObject {
  async account() {
    let key = await this.ctx.storage.get('key');
    if (!key) { key = generatePrivateKey(); await this.ctx.storage.put('key', key); }
    return privateKeyToAccount(key);
  }
  async amount() {
    const price = BigInt(await ask('eth_gasPrice', [])), want = price * GAS;
    return { price, each: want > MOST ? MOST : want };
  }
  async state() {
    const { address } = await this.account(), [{ price, each }, balance] = await Promise.all([this.amount(), ask('eth_getBalance', [address, 'latest']).then(BigInt)]);
    return { address, price, each, balance, open: balance > each + price * 21000n };
  }
  /** One at a time, so two people never get the same transaction number. */
  give(to, visitor) { return (this.last = (this.last ?? Promise.resolve()).catch(() => {}).then(() => this.send(to, visitor))); }
  async send(to, visitor) {
    const day = new Date().toISOString().slice(0, 10), counts = (await this.ctx.storage.get('counts')) ?? {}, today = counts.day === day ? counts : { day, all: 0, by: {} };
    const at = `a${to.toLowerCase()}`, from = `v${visitor}`;
    if ((today.by[at] ?? 0) >= LIMITS.address || (today.by[from] ?? 0) >= LIMITS.visitor || today.all >= LIMITS.everyone) return { status: 429 };
    const { address, price, each, open } = await this.state();
    if (!open) return { status: 503 };
    if (BigInt(await ask('eth_getBalance', [to, 'latest'])) >= each) return { status: 200 };
    const nonce = Math.max(Number(await ask('eth_getTransactionCount', [address, 'pending'])), this.next ?? 0);
    // Counted before sending, so a failure can never be used to get more.
    today.all++; today.by[at] = (today.by[at] ?? 0) + 1; today.by[from] = (today.by[from] ?? 0) + 1;
    await this.ctx.storage.put('counts', today);
    const raw = await (await this.account()).signTransaction({ chainId: 97, type: 'legacy', to, value: each, nonce, gas: 21000n, gasPrice: price });
    try { const hash = await ask('eth_sendRawTransaction', [raw]); this.next = nonce + 1; return { status: 200, hash }; } catch (e) { this.next = undefined; console.error('purse', String(e)); return { status: 503 }; }
  }
  async fetch(request) {
    try {
      if (request.method === 'GET') { const s = await this.state(); return answer(200, { open: s.open, address: s.address, balance: hex(s.balance), each: hex(s.each) }); }
      const { address } = await request.json().catch(() => ({}));
      if (!/^0x[0-9a-fA-F]{40}$/.test(address ?? '')) return answer(400, { error: 'address' });
      const { status, hash } = await this.give(address, request.headers.get('x-visitor') ?? 'none');
      return answer(status, { hash });
    } catch (e) { console.error('purse', String(e)); return answer(503, {}); }
  }
}

/** Only our own pages may ask, and the visitor is counted by a code that cannot be turned back into an address. */
export async function gas(request, env) {
  const { host, origin } = new URL(request.url);
  if (!['GET', 'POST'].includes(request.method)) return new Response('Not allowed', { status: 405, headers: { allow: 'GET, POST' } });
  if (request.method === 'POST' && request.headers.get('origin') !== origin) return answer(403, {});
  const day = new Date().toISOString().slice(0, 10), sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${host}|${day}|${request.headers.get('cf-connecting-ip')}`));
  const visitor = [...new Uint8Array(sum)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  return env.PURSE.get(env.PURSE.idFromName('purse')).fetch(new Request(request.url, { method: request.method, headers: { 'x-visitor': visitor }, body: request.method === 'POST' ? (await request.text()).slice(0, 200) : undefined }));
}
