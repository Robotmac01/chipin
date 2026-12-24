import assert from 'node:assert/strict';
import { test } from 'node:test';
import { csv, friends, kinds, locked, months, week } from './history.ts';
import type { Bill } from './types.ts';

const now = new Date(2026, 11, 23, 12);
const bill = (id: number, title: string, more: Partial<Bill> = {}): Bill => ({ id, title, youOrganise: false, payee: '0x', status: 'paid', deadline: new Date(2026, 11, 20).getTime() / 1000, joined: true, invited: false, people: ['a', 'b', 'c'].map((address, i) => ({ address, name: address, you: i === 0 })), ...more });
const rows = [{ bill: bill(1, 'Dinner'), total: 9000, limit: 2000, share: 2000, covered: true }, { bill: bill(2, 'Rent', { deadline: new Date(2026, 9, 2).getTime() / 1000 }), total: 30000, limit: 20000, share: 14000, covered: true }, { bill: bill(3, 'Trip', { status: 'open' }), total: 100, limit: 5000, share: null, covered: null }];

test('months add up what was paid and what an even share would be', () => {
  const m = months(rows, now);
  assert.deepEqual(m.map((x) => x.name), ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  assert.deepEqual([m[5].paid, m[5].even, m[3].paid, m[3].even, m[4].paid], [2000, 3000, 14000, 10000, 0]);
});
test('kinds, locked money and friends', () => {
  assert.deepEqual(kinds(rows).map((k) => k.paid), [2000, 14000, 0, 0]);
  assert.equal(locked(rows), 5000);
  assert.deepEqual(friends(rows.map((r) => r.bill)).map((f) => [f.address, f.bills, f.last.id]), [['b', 3, 3], ['c', 3, 3]]);
});
test('the file cannot carry a formula', () => {
  const out = csv([{ ...rows[0], bill: bill(1, '=HYPERLINK("x")') }]);
  assert.match(out, /"'=HYPERLINK\(""x""\)"/);
  assert.equal(csv(rows).split('\r\n').length, 3);
});
test('the week shows open bills on the day they close', () => {
  const b = bill(9, 'Gas', { status: 'open', deadline: new Date(2026, 11, 25, 9).getTime() / 1000 });
  assert.deepEqual(week([b, rows[0].bill], now).map((d) => d.bills.length), [0, 0, 1, 0, 0, 0, 0]);
});
test('a bill the limits did not cover counts as nothing paid', () => {
  const short = { ...rows[0], share: 0, covered: false };
  assert.equal(months([short], now)[5].even, 0);
  assert.equal(csv([short]).split('\r\n').length, 1);
});
