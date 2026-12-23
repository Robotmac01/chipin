import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTransaction, recoverTransactionAddress } from 'viem';
import { bundle } from './edge.mjs';

const stub = { name: 'cf', setup(b) { b.onResolve({ filter: /^cloudflare:/ }, () => ({ path: 'cf', namespace: 'cf' })); b.onLoad({ filter: /.*/, namespace: 'cf' }, () => ({ contents: 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }' })); } };
const { Purse, default: worker } = await import(`data:text/javascript;base64,${Buffer.from(await bundle({ external: [], plugins: [stub] })).toString('base64')}`);
const E18 = 10n ** 18n, who = (n) => `0x${n.toString(16).padStart(40, '0')}`;
/** A pretend network with real balances and transaction numbers. */
function world({ funds = E18, price = 10n ** 8n } = {}) {
  const store = new Map(), sent = [], held = new Map(); let mine;
  globalThis.fetch = async (_, { body }) => {
    const { method, params } = JSON.parse(body); let result;
    if (method === 'eth_gasPrice') result = price;
    if (method === 'eth_getBalance') result = params[0] === mine ? funds : (held.get(params[0].toLowerCase()) ?? 0n);
    if (method === 'eth_getTransactionCount') result = BigInt(sent.length);
    if (method === 'eth_sendRawTransaction') { const t = parseTransaction(params[0]); sent.push({ ...t, raw: params[0] }); funds -= t.value; return Response.json({ result: '0x1' }); }
    return Response.json({ result: `0x${result.toString(16)}` });
  };
  const purse = new Purse({ storage: { get: async (k) => structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); } } }, {});
  const env = { PURSE: { idFromName: (n) => n, get: () => purse }, SITE: { get: async () => null } };
  const post = (address, ip = '1.1.1.1', origin = 'https://chip.test') => worker.fetch(new Request('https://chip.test/gas', { method: 'POST', headers: { origin, 'cf-connecting-ip': ip }, body: JSON.stringify({ address }) }), env, {});
  const look = async () => (await worker.fetch(new Request('https://chip.test/gas'), env, {})).json();
  return { post, look, sent, held, store, ready: async () => { mine = (await purse.account()).address; } };
}

test('it covers a new account from its own key, and says nothing about that key', async () => {
  const w = world(); await w.ready();
  assert.equal((await w.post(who(1))).status, 200);
  const state = await w.look();
  assert.equal(state.open, true);
  assert.equal(await recoverTransactionAddress({ serializedTransaction: w.sent[0].raw }), state.address);
  assert.equal(w.sent[0].to.toLowerCase(), who(1)); assert.equal(w.sent[0].value, 9n * 10n ** 14n); assert.equal(w.sent[0].chainId, 97);
  assert.ok(!JSON.stringify(state).includes(w.store.get('key').slice(2)));
});
test('an account that still has enough gets nothing', async () => {
  const w = world(); await w.ready(); w.held.set(who(1), E18);
  assert.equal((await w.post(who(1))).status, 200); assert.equal(w.sent.length, 0);
});
test('many at once get different transaction numbers', async () => {
  const w = world(); await w.ready();
  await Promise.all([1, 2, 3, 4, 5].map((n) => w.post(who(n))));
  assert.deepEqual(w.sent.map((t) => t.nonce ?? 0), [0, 1, 2, 3, 4]);
});
test('one account, one visitor and one day each have a limit', async () => {
  const w = world({ funds: 100n * E18 }); await w.ready();
  for (let i = 0; i < 6; i++) assert.equal((await w.post(who(1), `9.9.9.${i}`)).status, 200);
  assert.equal((await w.post(who(1), '8.8.8.8')).status, 429);
  let ok = 0; for (let i = 0; i < 40; i++) ok += (await w.post(who(100 + i), '7.7.7.7')).status === 200;
  assert.equal(ok, 30);
  for (let i = 0; i < 300; i++) await w.post(who(1000 + i), `5.5.${i >> 8}.${i & 255}`);
  assert.equal(w.sent.length, 200);
});
test('a high network price cannot empty it, and an empty purse closes', async () => {
  const w = world({ price: 10n ** 12n }); await w.ready();
  await w.post(who(1)); assert.equal(w.sent[0].value, 10n ** 16n);
  const poor = world({ funds: 10n ** 14n }); await poor.ready();
  assert.equal((await poor.look()).open, false); assert.equal((await poor.post(who(1))).status, 503); assert.equal(poor.sent.length, 0);
});
test('other sites, bad addresses and other methods are refused', async () => {
  const w = world(); await w.ready();
  assert.equal((await w.post(who(1), '1.1.1.1', 'https://evil.test')).status, 403);
  assert.equal((await w.post('0x12')).status, 400); assert.equal((await w.post({ a: 1 })).status, 400);
  assert.equal(w.sent.length, 0);
});
