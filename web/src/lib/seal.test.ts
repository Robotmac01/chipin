import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, newKey, picture, seal, unseal } from './seal.ts';

const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, ...Array(900).fill(7)]);
test('a sealed face opens with its key and no other', async () => {
  const key = newKey(), sealed = await seal(key, '  Ada Ọbi  ', webp);
  const { name, photo } = await unseal(key, sealed);
  assert.equal(name, 'Ada Ọbi');
  assert.ok(photo.startsWith('data:image/webp;base64,'));
  await assert.rejects(unseal(key ^ 1n, sealed));
  sealed[40] ^= 1;
  await assert.rejects(unseal(key, sealed), 'a changed photo is refused');
});
test('the same face never looks the same twice', async () => {
  const key = newKey();
  assert.notDeepEqual(await seal(key, 'Ada', webp), await seal(key, 'Ada', webp));
});
test('anything that is not a picture is not shown', () => {
  assert.equal(picture(new TextEncoder().encode('<svg onload=alert(1)>')), '');
  assert.equal(picture(new Uint8Array()), '');
  assert.equal(cleanName('A\u202Eda\n'), 'Ada');
});
