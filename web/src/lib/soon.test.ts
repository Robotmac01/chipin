import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OPENS_LATER, SAVED, isWaiting, needed, openSoon, soon } from './soon.ts';

const after = <T>(ms: number, value: T) => new Promise<T>((done) => setTimeout(done, ms, value));
test('a quick answer comes through', async () => assert.equal(await soon(after(1, 7), 50), 7));
test('a slow answer does not hold anyone up', async () => assert.equal(await soon(after(80, 7), 10), undefined));
test('a silent privacy network does not hold anyone up', async () => assert.equal(await soon(Promise.reject(Object.assign(new Error('x'), { code: 'RELAYER_REQUEST_FAILED' })), 50), undefined));
test('a real refusal still stops the payment', async () => { await assert.rejects(soon(Promise.reject(Object.assign(new Error('no'), { code: 4001 })), 50)); });

const slow = () => Object.assign(new Error('Ciphertext not ready'), { code: 'RELAYER_REQUEST_FAILED' });
test('something not ready says so, then opens by itself', async () => {
  let n = 0; const seen: number[] = [];
  await assert.rejects(openSoon('k', async () => { if (++n < 3) throw slow(); return 9; }, (v) => seen.push(v), { wait: 20, pause: 5, tries: 5 }), { message: OPENS_LATER });
  assert.equal(isWaiting('k'), true);
  await after(60, 0);
  assert.deepEqual(seen, [9]);
  assert.equal(isWaiting('k'), false);
});
test('asking twice shows it once', async () => {
  let ready = false; const seen: number[] = [], read = async () => { if (!ready) throw slow(); return 1; }, go = () => openSoon('t', read, (v) => seen.push(v), { wait: 20, pause: 10, tries: 9 }).catch(() => {});
  await go(); await go(); ready = true; await after(60, 0);
  assert.deepEqual(seen, [1]);
});
test('a step that needs an answer explains itself', async () => { await assert.rejects(needed(Promise.reject(slow())), { message: SAVED }); });
