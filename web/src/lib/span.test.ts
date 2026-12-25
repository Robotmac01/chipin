import assert from 'node:assert/strict';
import { test } from 'node:test';
import { span } from './span.ts';

const MONTH = 30 * 86400;
test('takes any time the contracts accept, and nothing else', () => {
  assert.equal(span('10', 60, MONTH), 600);
  assert.equal(span(' 45 ', 60, MONTH), 2700);
  assert.equal(span('2', 3600, MONTH), 7200);
  assert.equal(span('30', 86400, MONTH), MONTH);
  for (const [text, unit] of [['9', 60], ['31', 86400], ['0', 3600], ['', 60], ['1.5', 3600], ['-10', 60], ['ten', 60], ['999999', 60]] as const) assert.equal(span(text, unit, MONTH), 0, text);
});
