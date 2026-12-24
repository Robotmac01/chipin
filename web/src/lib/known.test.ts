import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ZERO, after, covers, know, recall } from './known.ts';

const shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const a = `0x${'a'.repeat(64)}`, b = `0x${'b'.repeat(64)}`;
test('a figure is only used for the sealed value it belongs to', () => {
  const s = shelf(); know(a, { cents: 50_000 }, s);
  assert.deepEqual(recall(a.toUpperCase().replace('0X', '0x'), s), { cents: 50_000 });
  assert.equal(recall(b, s), undefined); assert.deepEqual(recall(ZERO, s), { cents: 0 });
});
test('a balance follows what you add and lock', () => {
  assert.deepEqual(after(after({ cents: 0 }, 50_000), -4_000), { cents: 46_000 });
  assert.deepEqual(after({ cents: 50_000 }, -4_000, true), { cents: 46_000, least: true });
  assert.equal(after({ cents: 1_000 }, -4_000), undefined);
});
test('an unknown balance only gives a floor, and never a refusal', () => {
  assert.equal(after(undefined, -100), undefined);
  const floor = after(undefined, 50_000); assert.deepEqual(floor, { cents: 50_000, least: true });
  assert.equal(covers(floor, 40_000), true); assert.equal(covers(floor, 60_000), undefined);
  assert.equal(covers({ cents: 100 }, 200), false); assert.equal(covers(undefined, 1), undefined);
});
test('damaged storage is ignored', () => { const s = shelf(); s.setItem('chipin-known', '{bad'); assert.equal(recall(a, s), undefined); know(a, { cents: 5 }, s); assert.deepEqual(recall(a, s), { cents: 5 }); });
