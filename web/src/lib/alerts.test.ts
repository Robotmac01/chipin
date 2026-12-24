import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changes, look, say } from './alerts.ts';
import type { Bill } from './types.ts';

const NOW = 1_000_000;
const bill = (friends: number, more: Partial<Bill> = {}): Bill => ({
  id: 1, title: 'Dinner', youOrganise: true, payee: '0x7', status: 'open', deadline: NOW + 86400, joined: true, invited: true,
  people: [{ address: '0xme', name: 'You', you: true }, ...Array.from({ length: friends }, (_, i) => ({ address: `0xf${i}`, name: '', you: false }))], ...more,
});
const names = (a: string) => (a === '0xf0' ? 'Amaka' : '');
const diff = (a: Bill, b: Bill, now = NOW) => changes(look(a, NOW), b, now).map((c) => say(c, names));

test('nothing changed means no alert', () => assert.deepEqual(diff(bill(2), bill(2)), []));
test('your own joining is not news', () => assert.deepEqual(diff({ ...bill(1), joined: false, people: bill(1).people.slice(1) }, bill(1)), []));
test('friends join by name, and the organiser hears when it is ready', () => {
  assert.deepEqual(diff(bill(0), bill(1)), ['Amaka joined']);
  assert.deepEqual(diff(bill(1), bill(2)), ['0xf1...0xf1 joined', 'Ready to split.']);
  assert.deepEqual(diff(bill(2), bill(4)), ['0xf2...0xf2 joined', '0xf3...0xf3 joined']);
  assert.deepEqual(diff(bill(1), bill(0)), ['Amaka left']);
});
test('results', () => {
  assert.deepEqual(diff(bill(2), bill(2, { status: 'paid' })), ['Settled. See how it ended.']);
  assert.deepEqual(diff(bill(2), bill(2, { status: 'cancelled' })), ['Cancelled. Take your money back.']);
  assert.deepEqual(diff(bill(2), bill(2, { status: 'paying' })), ['The split has started.']);
});
test('deadlines are announced once', () => {
  assert.deepEqual(diff(bill(2), bill(2), NOW + 86400 - 3600), ['Closes soon.']);
  assert.deepEqual(diff(bill(2), bill(2), NOW + 86400), ['Time is up. Anyone can split it now.']);
  assert.deepEqual(changes(look(bill(2), NOW + 86400), bill(2), NOW + 90000), []);
});
test('no alert carries an amount', () => {
  for (const s of ['open', 'paying', 'paid', 'cancelled'] as const) for (const t of diff(bill(1), bill(3, { status: s }))) assert.ok(!/\$/.test(t));
});
