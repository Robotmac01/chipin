import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';

import { inStep } from './clock.ts';
import { encodeFunctionData, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const WINDOW = 3600, DAY = 86400;
const units = (n: number) => BigInt(n) * 1_000_000n;
const cents = (n: number) => n * 100;

async function world(tokenName: 'TestConfidentialUSD' | 'HostileToken' = 'TestConfidentialUSD') {
  const { fhevm, viem, networkHelpers } = await inStep(await network.create());
  const wallets = await viem.getWalletClients();
  const token = await viem.deployContract(tokenName);
  const chip = await viem.deployContract('ChipIn', [token.address]);
  const pots = await viem.deployContract('Pots', [token.address]);
  const faces = await viem.deployContract('Faces', [chip.address]);
  type W = (typeof wallets)[number];
  const as = (w: W) => ({ account: w.account });
  const key = privateKeyToAccount(generatePrivateKey());
  for (const w of wallets.slice(0, 6)) {
    await token.write.mint([w.account.address, units(1000)]);
    for (const c of [chip, pots]) await token.write.setOperator([c.address, 2 ** 47], as(w));
  }
  const sign = (name: string, address: `0x${string}`, field: string, id: bigint, guest: `0x${string}`, by = key) => by.signTypedData({
    domain: { name, version: '1', chainId: 31337, verifyingContract: address },
    types: { Invite: [{ name: field, type: 'uint256' }, { name: 'guest', type: 'address' }] },
    primaryType: 'Invite', message: { [field]: id, guest },
  });
  const enc = (value: number, c: { address: `0x${string}` }, w: W) => fhevm.helpers.encryptUint32({ value, contractAddress: c.address, userAddress: w.account.address });
  const balanceOf = async (w: W) => {
    const h = await token.read.confidentialBalanceOf([w.account.address]);
    return BigInt(h) === 0n ? 0n : fhevm.helpers.decryptUint64({ euint64: h, contractAddress: token.address, userAddress: w.account.address });
  };
  return { fhevm, viem, networkHelpers, wallets, token, chip, pots, faces, as, key, sign, enc, balanceOf };
}

async function pot(goal: number, tokenName: 'TestConfidentialUSD' | 'HostileToken' = 'TestConfidentialUSD') {
  const s = await world(tokenName);
  const payee = s.wallets[8], outsider = s.wallets[9];
  await s.pots.write.createPot(['Gift', payee.account.address, s.key.address, WINDOW, goal], s.as(s.wallets[0]));
  const give = async (i: number, value: number, sig?: `0x${string}`) => {
    const w = s.wallets[i], e = await s.enc(value, s.pots, w);
    return s.pots.write.give([1n, e.externalEuint32, e.inputProof, sig ?? (await s.sign('ChipInPots', s.pots.address, 'potId', 1n, w.account.address))], s.as(w));
  };
  const read = async (handle: `0x${string}`, w: (typeof s.wallets)[number]) => s.fhevm.helpers.decryptUint32({ euint32: handle, contractAddress: s.pots.address, userAddress: w.account.address });
  const settle = async (by = 0) => {
    await s.pots.write.check([1n], s.as(s.wallets[by]));
    const { reached } = await s.pots.read.getPot([1n]);
    const r = await s.fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: reached });
    await s.pots.write.confirm([1n, r.clearValue, r.checkSignaturesArgs.decryptionProof]);
    return r.clearValue;
  };
  return { ...s, payee, outsider, give, read, settle };
}

void describe('Pots', () => {
  void it('pays the exact sum once the goal is reached, and only the payee learns it', async () => {
    const s = await pot(cents(100));
    await s.give(0, cents(20)); await s.give(1, cents(30)); await s.give(2, cents(40));
    assert.equal(await s.settle(), false);
    await assert.rejects(s.pots.write.payOut([1n], s.as(s.wallets[0])), 'a goal needs a proven yes');
    await s.give(2, cents(15), '0x');
    assert.equal(await s.settle(), true);
    await s.pots.write.payOut([1n], s.as(s.outsider));
    assert.equal(await s.balanceOf(s.payee), units(105));
    const { sum, status } = await s.pots.read.getPot([1n]);
    assert.equal(status, 3);
    assert.equal(await s.read(sum, s.payee), cents(105));
    await assert.rejects(s.read(sum, s.wallets[0]));
    await assert.rejects(s.pots.write.payOut([1n]));
  });

  void it('keeps each gift from everyone but its giver', async () => {
    const s = await pot(0);
    for (const i of [0, 1, 2]) await s.give(i, cents(10 + i));
    const gift = await s.pots.read.giftOf([1n, s.wallets[1].account.address]);
    assert.equal(await s.read(gift, s.wallets[1]), cents(11));
    for (const w of [s.wallets[0], s.payee, s.outsider]) await assert.rejects(s.read(gift, w));
    await assert.rejects(s.read((await s.pots.read.getPot([1n])).sum, s.payee), 'the sum is closed until it is paid');
  });

  void it('pays an open pot without asking anything in public', async () => {
    const s = await pot(0);
    await s.give(0, cents(5)); await s.give(1, cents(6));
    await assert.rejects(s.pots.write.payOut([1n], s.as(s.wallets[0])), 'needs three people');
    await s.give(2, cents(7));
    await assert.rejects(s.pots.write.payOut([1n], s.as(s.wallets[1])), 'only the organiser before the deadline');
    await assert.rejects(s.pots.write.check([1n], s.as(s.wallets[0])));
    await s.pots.write.payOut([1n], s.as(s.wallets[0]));
    assert.equal(await s.balanceOf(s.payee), units(18));
  });

  void it('only admits people with a valid, personal invite', async () => {
    const s = await pot(0), guest = s.wallets[1].account.address;
    await assert.rejects(s.give(1, 100, '0x'));
    await assert.rejects(s.give(1, 100, await s.sign('ChipInPots', s.pots.address, 'potId', 2n, guest)));
    await assert.rejects(s.give(1, 100, await s.sign('ChipInPots', s.pots.address, 'potId', 1n, s.wallets[2].account.address)));
    await assert.rejects(s.give(1, 100, await s.sign('ChipIn', s.chip.address, 'billId', 1n, guest)), 'a bill invite is no use here');
    await s.give(1, 100);
  });

  void it('returns gifts in any order, and never counts money that did not arrive', async () => {
    const s = await pot(cents(100));
    for (const i of [0, 1, 2, 3]) await s.give(i, cents(10));
    await s.give(3, cents(5000), '0x'); // More than the balance, so nothing moves.
    assert.equal(await s.read(await s.pots.read.giftOf([1n, s.wallets[3].account.address]), s.wallets[3]), cents(10));
    await s.pots.write.takeBack([1n], s.as(s.wallets[0]));
    await assert.rejects(s.pots.write.takeBack([1n], s.as(s.wallets[0])));
    await s.pots.write.takeBack([1n], s.as(s.wallets[3]));
    await s.give(0, cents(80));
    assert.equal(await s.settle(), true);
    await assert.rejects(s.pots.write.takeBack([1n], s.as(s.wallets[1])));
    await s.pots.write.payOut([1n]);
    assert.equal(await s.balanceOf(s.payee), units(100));
    for (const [i, left] of [[0, 920], [1, 990], [2, 990], [3, 1000]]) assert.equal(await s.balanceOf(s.wallets[i]), units(left));
  });

  void it('unlocks a pot that is cancelled or whose payee cannot receive', async () => {
    const s = await pot(cents(20), 'HostileToken');
    for (const i of [0, 1, 2]) await s.give(i, cents(10));
    assert.equal(await s.settle(), true);
    const token = await s.viem.getContractAt('HostileToken', s.token.address);
    await token.write.setBlocked([s.payee.account.address, true]);
    await assert.rejects(s.pots.write.payOut([1n]));
    await assert.rejects(s.pots.write.rescue([1n]));
    await s.networkHelpers.time.increase(WINDOW + 3 * DAY + 1);
    await s.pots.write.rescue([1n]);
    await token.write.setReentry([s.pots.address, encodeFunctionData({ abi: s.pots.abi, functionName: 'takeBack', args: [1n] })]);
    for (const i of [0, 1, 2]) await s.pots.write.takeBack([1n], s.as(s.wallets[i]));
    assert.equal(await token.read.reentryFailed(), true);
    for (const i of [0, 1, 2]) assert.equal(await s.balanceOf(s.wallets[i]), units(1000));
  });

  void it('caps checks and rejects a false answer', async () => {
    const s = await pot(cents(500));
    for (const i of [0, 1, 2]) await s.give(i, cents(1));
    await s.pots.write.check([1n], s.as(s.wallets[0]));
    const { reached } = await s.pots.read.getPot([1n]);
    const r = await s.fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: reached });
    await assert.rejects(s.pots.write.confirm([1n, true, r.checkSignaturesArgs.decryptionProof]));
    await s.pots.write.confirm([1n, false, r.checkSignaturesArgs.decryptionProof]);
    await s.settle(); await s.settle();
    await assert.rejects(s.pots.write.check([1n], s.as(s.wallets[0])));
  });
});

void describe('Faces', () => {
  const SECRET = 0x1234567890abcdef1234567890abcdefn, photo = toHex(new Uint8Array(4000).map((_, i) => i % 251));
  async function table() {
    const s = await world();
    const e = await s.enc(cents(90), s.chip, s.wallets[0]);
    await s.chip.write.createBill(['Dinner', s.wallets[8].account.address, s.key.address, WINDOW, e.externalEuint32, e.inputProof], s.as(s.wallets[0]));
    const join = async (i: number) => {
      const w = s.wallets[i], x = await s.enc(cents(10), s.chip, w);
      await s.chip.write.chipIn([1n, x.externalEuint32, x.inputProof, await s.sign('ChipIn', s.chip.address, 'billId', 1n, w.account.address)], s.as(w));
    };
    const save = async (i: number, bills: bigint[], bytes = photo) => {
      const w = s.wallets[i], x = await s.fhevm.helpers.encryptUint128({ value: SECRET, contractAddress: s.faces.address, userAddress: w.account.address });
      return s.faces.write.save([bytes, x.externalEuint128, x.inputProof, bills], s.as(w));
    };
    const open = async (owner: number, by: number) => {
      const [{ key }] = await s.faces.read.getFaces([[s.wallets[owner].account.address]]);
      return s.fhevm.helpers.decryptUint128({ euint128: key, contractAddress: s.faces.address, userAddress: s.wallets[by].account.address });
    };
    return { ...s, join, save, open };
  }

  void it('stores the sealed photo exactly and opens it only for people on the bill', async () => {
    const s = await table();
    await s.join(1); await s.join(2);
    const hash = await s.save(1, [1n]);
    const { gasUsed } = await (await s.viem.getPublicClient()).getTransactionReceipt({ hash });
    console.log(`save a face: gas ${gasUsed}`);
    assert.equal(await s.faces.read.sealedFace([s.wallets[1].account.address]), photo);
    assert.equal(await s.open(1, 1), SECRET);
    assert.equal(await s.open(1, 2), SECRET);
    assert.equal(await s.open(1, 0), SECRET, 'the organiser chose the guests, so they can see them');
    await assert.rejects(s.open(1, 3));
    await assert.rejects(s.open(1, 8), 'the payee is not on the bill');
  });

  void it('introduces a whole table in one go, and only from inside it', async () => {
    const s = await table();
    await s.save(1, []); await s.save(2, []);
    await s.join(1); await s.join(2); await s.join(3);
    await assert.rejects(s.open(1, 2));
    await assert.rejects(s.faces.write.introduce([1n], s.as(s.wallets[5])));
    await assert.rejects(s.faces.write.introduce([7n], s.as(s.wallets[1])));
    await s.faces.write.introduce([1n], s.as(s.wallets[3]));
    for (const [a, b] of [[1, 2], [2, 1], [1, 3], [2, 3], [1, 0]]) assert.equal(await s.open(a, b), SECRET);
    await assert.rejects(s.open(1, 5));
  });

  void it('checks what it is given, and lets you take your photo down', async () => {
    const s = await table();
    await assert.rejects(s.save(1, [1n]), 'not on this bill');
    await assert.rejects(s.save(1, [], '0x00'));
    await assert.rejects(s.save(1, [], toHex(new Uint8Array(8001))));
    await assert.rejects(s.faces.write.remove(s.as(s.wallets[1])));
    await s.save(1, []);
    await s.faces.write.remove(s.as(s.wallets[1]));
    assert.equal(await s.faces.read.sealedFace([s.wallets[1].account.address]), '0x');
  });
});
