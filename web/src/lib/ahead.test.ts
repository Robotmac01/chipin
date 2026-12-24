import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sealer } from './ahead.ts';

const nap = (ms = 5) => new Promise((done) => setTimeout(done, ms));
const make = (fail = 0) => { const calls: string[] = []; return { calls, s: sealer(async (c, v) => { calls.push(`${c}${v}`); await nap(); if (calls.length <= fail) throw new Error('no'); return [`0x${v}`, '0x'] as const; }) }; };
test('an amount sealed while typing is reused once', async () => {
  const { s, calls } = make();
  s.ahead('a', 40); await nap(20);
  assert.equal((await s.take('a', 40))[0], '0x40');
  assert.equal((await s.take('a', 40))[0], '0x40');
  assert.deepEqual(calls, ['a40', 'a40']);
});
test('only the last amount typed is sealed next', async () => {
  const { s, calls } = make();
  s.ahead('a', 4); s.ahead('a', 45); s.ahead('a', 450); await nap(30);
  assert.deepEqual(calls, ['a4', 'a450']);
});
test('a seal is never used for another amount or contract', async () => {
  const { s, calls } = make();
  s.ahead('a', 40); await nap(20);
  await s.take('b', 40); await s.take('a', 41);
  assert.deepEqual(calls, ['a40', 'b40', 'a41']);
});
test('a failed early seal is tried again on the button', async () => {
  const { s } = make(1);
  s.ahead('a', 40);
  assert.equal((await s.take('a', 40))[0], '0x40');
});
