import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';

import { inStep } from './clock.ts';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const HOUR = 3600, cents = (n: number) => n * 100;
const NAMES = ['Mama Put', 'Kilimanjaro', 'Sky Grill'], PRICES = [cents(8), cents(20), cents(55)];

async function plan(names = NAMES, prices = PRICES) {
  const { fhevm, viem, networkHelpers } = await inStep(await network.create());
  const wallets = await viem.getWalletClients(), plans = await viem.deployContract('Plans'), key = privateKeyToAccount(generatePrivateKey());
  type W = (typeof wallets)[number];
  const as = (w: W) => ({ account: w.account });
  const make = (n: string[], p: number[], title = 'Friday', window = HOUR) => plans.write.createPlan([title, n, p, key.address, window], as(wallets[0]));
  await make(names, prices);
  const sign = (id: bigint, w: W, by = key) => by.signTypedData({
    domain: { name: 'ChipInPlans', version: '1', chainId: 31337, verifyingContract: plans.address },
    types: { Invite: [{ name: 'planId', type: 'uint256' }, { name: 'guest', type: 'address' }] }, primaryType: 'Invite', message: { planId: id, guest: w.account.address },
  });
  const answer = async (i: number, value: number, sig?: `0x${string}`, id = 1n) => {
    const w = wallets[i], e = await fhevm.helpers.encryptUint32({ value, contractAddress: plans.address, userAddress: w.account.address });
    return plans.write.answer([id, e.externalEuint32, e.inputProof, sig ?? (await sign(id, w))], as(w));
  };
  const proof = async (id = 1n) => { const { result } = await plans.read.getPlan([id]); return fhevm.helpers.decryptPublicUint8WithSignatures({ euint8: result }); };
  const settle = async (id = 1n) => {
    const hash = await plans.write.ask([id], as(wallets[0])), r = await proof(id);
    await plans.write.confirm([id, Number(r.clearValue), r.checkSignaturesArgs.decryptionProof], as(wallets[9]));
    return { pick: (await plans.read.getPlan([id])).pick, hash };
  };
  const read = async (i: number, w: W) => fhevm.helpers.decryptUint32({ euint32: await plans.read.budgetOf([1n, wallets[i].account.address]), contractAddress: plans.address, userAddress: w.account.address });
  return { fhevm, viem, networkHelpers, wallets, plans, key, as, make, sign, answer, proof, settle, read };
}

void describe('Plans', () => {
  void it('picks the best option the lowest budget covers, at every edge', async () => {
    const s = await plan();
    let id = 1n;
    for (const [low, want] of [[cents(8) - 1, 0], [cents(8), 1], [cents(20) - 1, 1], [cents(20), 2], [cents(55), 3], [0, 0]] as const) {
      if (id > 1n) await s.make(NAMES, PRICES);
      await s.answer(0, cents(300), undefined, id); await s.answer(1, low, undefined, id); await s.answer(2, cents(90), undefined, id);
      assert.equal((await s.settle(id)).pick, want, `lowest ${low}`);
      id++;
    }
  });

  void it('lets only the person who sealed a budget open it, before and after', async () => {
    const s = await plan();
    await s.answer(0, cents(60)); await s.answer(1, cents(21)); await s.answer(2, cents(90));
    await s.settle();
    assert.equal(await s.read(1, s.wallets[1]), cents(21));
    for (const other of [0, 2, 9]) await assert.rejects(s.read(1, s.wallets[other]));
  });

  void it('counts a changed budget, and nobody twice', async () => {
    const s = await plan();
    await s.answer(0, cents(60)); await s.answer(1, cents(60)); await s.answer(2, cents(60));
    await s.answer(1, cents(10), '0x');
    assert.equal((await s.plans.read.getPlan([1n])).people.length, 3);
    assert.equal((await s.settle()).pick, 1);
  });

  void it('can be asked once, and never with fewer than three people', async () => {
    const s = await plan(), [a, , , stranger] = s.wallets;
    await s.answer(0, cents(60)); await s.answer(1, cents(60));
    await assert.rejects(s.plans.write.ask([1n], s.as(a)));
    await s.answer(2, cents(60));
    await assert.rejects(s.plans.write.ask([1n], s.as(stranger)), 'only the organiser before the deadline');
    await s.networkHelpers.time.increase(HOUR + 1);
    await assert.rejects(s.answer(1, cents(1), '0x'), 'closed after the deadline');
    await s.plans.write.ask([1n], s.as(stranger));
    await assert.rejects(s.answer(1, cents(1), '0x'));
    const r = await s.proof();
    await assert.rejects(s.plans.write.confirm([1n, 0, r.checkSignaturesArgs.decryptionProof]), 'a false answer');
    await s.plans.write.confirm([1n, Number(r.clearValue), r.checkSignaturesArgs.decryptionProof]);
    await assert.rejects(s.plans.write.ask([1n], s.as(a)));
    await assert.rejects(s.plans.write.confirm([1n, Number(r.clearValue), r.checkSignaturesArgs.decryptionProof]));
  });

  void it('only admits people with a valid, personal invite', async () => {
    const s = await plan(), forged = privateKeyToAccount(generatePrivateKey());
    await assert.rejects(s.answer(1, cents(5), '0x'));
    await assert.rejects(s.answer(1, cents(5), await s.sign(1n, s.wallets[1], forged)));
    await assert.rejects(s.answer(1, cents(5), await s.sign(1n, s.wallets[2])));
    await assert.rejects(s.answer(1, cents(5), await s.sign(2n, s.wallets[1])));
  });

  void it('checks what it is given, and can be cancelled only by its organiser', async () => {
    const s = await plan();
    await assert.rejects(s.make(['One'], [cents(5)]));
    await assert.rejects(s.make(NAMES, [cents(8), cents(8), cents(9)]), 'prices must rise');
    await assert.rejects(s.make(NAMES, [0, cents(8), cents(9)]));
    await assert.rejects(s.make(NAMES, [cents(8), cents(9)]));
    await assert.rejects(s.make(['A', '', 'C'], PRICES));
    await assert.rejects(s.make(NAMES, PRICES, 'x'.repeat(61)));
    await assert.rejects(s.make(NAMES, PRICES, 'Ok', 60));
    await assert.rejects(s.plans.write.cancel([1n], s.as(s.wallets[1])));
    await s.plans.write.cancel([1n], s.as(s.wallets[0]));
    await assert.rejects(s.answer(1, cents(5)));
    await assert.rejects(s.plans.write.ask([7n], s.as(s.wallets[0])));
  });

  void it('stays inside the Zama transaction limits with ten people and four options', async () => {
    const s = await plan(['A', 'B', 'C', 'D'], [100, 200, 300, 400]);
    for (let i = 0; i < 10; i++) await s.answer(i, 250 + i * 100);
    const { pick, hash } = await s.settle();
    assert.equal(pick, 2);
    const receipt = await (await s.viem.getPublicClient()).getTransactionReceipt({ hash });
    const { globalHCU, maxHCUDepth } = await s.fhevm.computeTransactionHCU(hash);
    console.log(`ask ten people: gas ${receipt.gasUsed}, HCU ${globalHCU}, depth ${maxHCUDepth}`);
    assert.ok(globalHCU < 20_000_000 && maxHCUDepth < 5_000_000);
  });
});
