import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closes, fit, parts, whole, words } from './span.ts';

test('turns wheels into a time the contracts accept', () => {
  const month = 30 * 86400;
  assert.deepEqual(parts(95_400), [1, 2, 30]);
  for (const s of [600, 2700, 86400, month]) assert.equal(whole(parts(s)), s);
  assert.equal(fit(0, month), 600);
  assert.equal(fit(month + 60, month), month);
  assert.equal(words(95_400), '1 day 2 hours 30 minutes');
  assert.equal(words(600), '10 minutes');
  const noon = new Date(2026, 11, 25, 12).getTime();
  assert.match(closes(600, noon), /^Today, /);
  assert.match(closes(13 * 3600, noon), /^Tomorrow, /);
  assert.doesNotMatch(closes(3 * 86400, noon), /^To/);
});
