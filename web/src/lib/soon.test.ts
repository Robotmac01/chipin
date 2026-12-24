import assert from 'node:assert/strict';
import { test } from 'node:test';
import { soon } from './soon.ts';

const after = <T>(ms: number, value: T) => new Promise<T>((done) => setTimeout(done, ms, value));
test('a quick answer comes through', async () => assert.equal(await soon(after(1, 7), 50), 7));
test('a slow answer does not hold anyone up', async () => assert.equal(await soon(after(80, 7), 10), undefined));
test('a silent privacy network does not hold anyone up', async () => assert.equal(await soon(Promise.reject(Object.assign(new Error('x'), { code: 'RELAYER_REQUEST_FAILED' })), 50), undefined));
test('a real refusal still stops the payment', async () => { await assert.rejects(soon(Promise.reject(Object.assign(new Error('no'), { code: 4001 })), 50)); });
