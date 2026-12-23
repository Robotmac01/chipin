import assert from 'node:assert/strict';
import { test } from 'node:test';
import { photoFor, timeLeft } from './look.ts';

test('photos suit the bill', () => {
  assert.equal(photoFor('December rent'), 'rent');
  assert.equal(photoFor('Lekki beach weekend'), 'trip');
  assert.equal(photoFor("Tunde's birthday"), 'celebration');
  assert.equal(photoFor('For Claude'), 'dinner');
});
test('time left', () => {
  assert.equal(timeLeft(0), 'Time is up');
  assert.equal(timeLeft(90), '1m 30s left');
  assert.equal(timeLeft(90061), '1d 1h left');
});
