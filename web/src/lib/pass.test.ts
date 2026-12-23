import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recoverMessageAddress, recoverTypedDataAddress } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { pack, unpack } from './backup.ts';
import { type Pass, parseLink, passLink } from './pass.ts';

const key = generatePrivateKey(), p: Pass = { key, address: privateKeyToAccount(key).address, name: 'Adé O', kept: false };
const parts = (link: string) => link.split('#')[1].split('-');
test('an account link opens the same account', () => assert.deepEqual(parseLink(parts(passLink(p, 'https://x'))), { key, name: 'Adé O' }));
test('the key is only ever after the hash, so it is never sent to a server', () => assert.ok(!passLink(p, 'https://x').split('#')[0].includes(key.slice(2))));
test('damaged links are refused', () => { for (const bad of ['account-12-', `account-${'g'.repeat(64)}-`, `account-${key.slice(2)}-abc`, `account-${key.slice(2)}-${'ab'.repeat(97)}`]) assert.equal(parseLink(bad.split('-')), null); });
test('a backup never holds the account key, and cannot plant one', () => {
  const m = new Map([['chipin-pass', JSON.stringify(p)], ['chipin-names', '{}']]);
  const store = { get length() { return m.size; }, key: (i: number) => [...m.keys()][i], getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } } as unknown as Storage;
  assert.ok(!pack(store).includes(key.slice(2)));
  m.delete('chipin-pass'); unpack(JSON.stringify({ app: 'chip-in', data: { 'chipin-names': '{}', 'chipin-pass': JSON.stringify(p) } }), store);
  assert.equal(m.get('chipin-pass'), undefined);
});
test('it signs like a wallet app', async () => {
  const { answer } = await import('./sign.ts');
  const data = { domain: { name: 'T', version: '1', chainId: 97, verifyingContract: '0x1111111111111111111111111111111111111111' }, types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], Go: [{ name: 'n', type: 'uint256' }, { name: 'who', type: 'address[]' }] }, primaryType: 'Go', message: { n: '12345678901234567890', who: ['0x2222222222222222222222222222222222222222'] } } as const;
  const signature = (await answer(p, 'eth_signTypedData_v4', [p.address, JSON.stringify(data)])) as `0x${string}`;
  assert.equal(await recoverTypedDataAddress({ ...data, message: { ...data.message, n: 12345678901234567890n }, signature } as never), p.address);
  assert.equal(await recoverMessageAddress({ message: { raw: '0x6869' }, signature: (await answer(p, 'personal_sign', ['0x6869', p.address])) as `0x${string}` }), p.address);
});
