import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from './money.ts';
import { fairSplit } from './split.ts';

test('matches the contract test', () => {
  assert.deepEqual(fairSplit(50000, [4000, 8000, 15000, 20000, 30000]), [4000, 8000, 12667, 12667, 12666]);
});

test('always adds up, never passes a limit, and treats equals equally', () => {
  for (let run = 0; run < 5000; run++) {
    const limits = Array.from({ length: 3 + (run % 4) }, () => Math.floor(Math.random() * 90000));
    const total = 1 + Math.floor(Math.random() * 200000);
    const shares = fairSplit(total, limits);
    if (limits.reduce((a, b) => a + b, 0) < total) { assert.equal(shares, null); continue; }
    assert.equal(shares!.reduce((a, b) => a + b, 0), total);
    shares!.forEach((s, i) => assert.ok(s >= 0 && s <= limits[i]));
    const top = shares!.filter((s, i) => s < limits[i]);
    if (top.length) assert.ok(Math.max(...shares!) - Math.min(...top) <= 1);
  }
});

test('refuses unclear amounts', () => {
  for (const bad of ['', '-5', '1e9', '1.234', '0x10', 'NaN', '12345678', '5.', '<b>']) assert.equal(parse(bad), null);
  assert.equal(parse('$1,250.5'), 125050);
});
