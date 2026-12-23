import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pack, unpack, wipe } from './backup.ts';

class Memory { m = new Map<string, string>(); get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } }
const store = (o: Record<string, string>) => { const s = new Memory(); for (const [k, v] of Object.entries(o)) s.setItem(k, v); return s as unknown as Storage; };

test('a backup moves to another browser and keeps what is there', () => {
  const file = pack(store({ 'chipin-names': '{"0xa":"Ada","0xb":"Old"}', 'chipin-invites': '{"x-1":"0x1"}', 'other-site': 'secret', 'chipin-wallet': 'rabby' }));
  assert.doesNotMatch(file, /secret|rabby/);
  const there = store({ 'chipin-names': '{"0xb":"Bola"}' });
  assert.equal(unpack(file, there), 2);
  assert.deepEqual(JSON.parse(there.getItem('chipin-names')!), { '0xa': 'Ada', '0xb': 'Bola' });
});
test('other files are refused and cannot write elsewhere', () => {
  assert.throws(() => unpack('{"app":"x"}', store({})));
  const s = store({});
  assert.throws(() => unpack('{"app":"chip-in","data":{"chipin-signed-out":"1","evil":"1"}}', s));
  assert.equal(s.length, 0);
});
test('clearing leaves other sites alone', () => { const s = store({ 'chipin-names': '{}', keep: '1' }); wipe(s); assert.equal(s.getItem('keep'), '1'); assert.equal(s.length, 1); });
