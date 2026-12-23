import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addUp, comfortable, summary } from './insights.ts';

test('summary compares your share with an even split', () => {
  assert.deepEqual(summary([]), { paid: 0, extra: 0, count: 0 });
  assert.deepEqual(summary([{ share: 4000, total: 50000, people: 5 }, { share: 13000, total: 50000, people: 5 }]), { paid: 17000, extra: -3000, count: 2 });
});
test('a comfortable limit is whole dollars and never more than asked', () => {
  assert.equal(comfortable(45_050, 10), 4500);
  assert.equal(comfortable(900, 5), 0);
});
test('items and tip', () => {
  assert.equal(addUp([1250, null, 2000], 10), 3575);
  assert.equal(addUp([], 15), 0);
});
