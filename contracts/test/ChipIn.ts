import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';

import { inStep } from './clock.ts';
import { encodeFunctionData } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const WINDOW = 3600;
const DAY = 86400;
const cents = (n: number) => Math.round(n * 100);
const units = (n: number) => BigInt(cents(n)) * 10_000n;

/** The same rule in plain numbers: sum of min(limit, level) equals the total, exact to the cent. */
function fairSplit(total: number, limits: number[]) {
  const full = limits.map((l) => limits.reduce((s, x) => s + Math.min(x, l), 0) <= total);
  const rest = total - limits.reduce((s, l, i) => s + (full[i] ? l : 0), 0);
  const n = full.filter((f) => !f).length;
  let spare = n ? rest % n : 0;
  return limits.map((l, i) => (full[i] ? l : Math.floor(rest / n) + (spare-- > 0 ? 1 : 0)));
}

async function setup(count = 5, tokenName: 'TestConfidentialUSD' | 'HostileToken' = 'TestConfidentialUSD', balance = 1000) {
  const { fhevm, viem, networkHelpers } = await inStep(await network.create());
  const wallets = await viem.getWalletClients();
  const people = wallets.slice(0, count);
  const payee = wallets[8];
  const outsider = wallets[9];
  const token = await viem.deployContract(tokenName);
  const chip = await viem.deployContract('ChipIn', [token.address]);
  const as = (w: (typeof wallets)[number]) => ({ account: w.account });
  const inviteKey = privateKeyToAccount(generatePrivateKey());
  for (const p of people) {
    await token.write.mint([p.account.address, units(balance)]);
    await token.write.setOperator([chip.address, 2 ** 47], as(p));
  }
  const encrypt = (value: number, w: (typeof wallets)[number]) =>
    fhevm.helpers.encryptUint32({ value, contractAddress: chip.address, userAddress: w.account.address });
  const invite = (guest: `0x${string}`, billId = 1n, key = inviteKey) =>
    key.signTypedData({
      domain: { name: 'ChipIn', version: '1', chainId: 31337, verifyingContract: chip.address },
      types: { Invite: [{ name: 'billId', type: 'uint256' }, { name: 'guest', type: 'address' }] },
      primaryType: 'Invite',
      message: { billId, guest },
    });
  const create = async (total: number, to = payee.account.address) => {
    const e = await encrypt(total, people[0]);
    await chip.write.createBill(['Dinner', to, inviteKey.address, WINDOW, e.externalEuint32, e.inputProof], as(people[0]));
  };
  const chipIn = async (i: number, limit: number, sig?: `0x${string}`) => {
    const e = await encrypt(limit, people[i]);
    return chip.write.chipIn([1n, e.externalEuint32, e.inputProof, sig ?? (await invite(people[i].account.address))], as(people[i]));
  };
  const answer = async () => {
    const { covered } = await chip.read.getBill([1n]);
    return fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: covered });
  };
  const confirm = async () => {
    const r = await answer();
    await chip.write.confirm([1n, r.clearValue, r.checkSignaturesArgs.decryptionProof]);
    return r.clearValue;
  };
  const balanceOf = async (w: (typeof wallets)[number]) => {
    const h = await token.read.confidentialBalanceOf([w.account.address]);
    if (BigInt(h) === 0n) return 0n;
    return fhevm.helpers.decryptUint64({ euint64: h, contractAddress: token.address, userAddress: w.account.address });
  };
  const mine = async (i: number, field: 'limit' | 'share', reader = people[i]) =>
    fhevm.helpers.decryptUint32({
      euint32: (await chip.read.getPerson([1n, people[i].account.address]))[field],
      contractAddress: chip.address,
      userAddress: reader.account.address,
    });
  const all = people.map((p) => p.account.address);
  return { fhevm, viem, networkHelpers, people, payee, outsider, token, chip, as, inviteKey, invite, encrypt, create, chipIn, answer, confirm, balanceOf, mine, all };
}

void describe('ChipIn split', () => {
  void it('splits 500 across limits of 40, 80, 150, 200 and 300', async () => {
    const s = await setup();
    const limits = [40, 80, 150, 200, 300];
    await s.create(cents(500));
    for (const [i, l] of limits.entries()) await s.chipIn(i, cents(l));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    assert.equal(await s.confirm(), true);
    const shares = [];
    for (let i = 0; i < 5; i++) shares.push(await s.mine(i, 'share'));
    assert.deepEqual(shares, [4000, 8000, 12667, 12667, 12666]);

    await s.chip.write.payOut([1n, s.all]);
    assert.equal(await s.balanceOf(s.payee), units(500));
    for (let i = 0; i < 5; i++) assert.equal(await s.balanceOf(s.people[i]), units(1000) - BigInt(shares[i]) * 10_000n);
    assert.equal((await s.chip.read.getBill([1n])).status, 3);
    await assert.rejects(s.chip.write.payOut([1n, s.all]));
  });

  void it('matches the plain rule on random and edge bills', async () => {
    const cases: [number, number[]][] = [
      [cents(90), [cents(30), cents(30), cents(30)]],
      [100, [1000, 1000, 1000]],
      [10_000, [0, 0, 10_000]],
      [1, [5, 5, 5, 5]],
      [cents(100), [cents(100), cents(100), cents(100), cents(100), cents(100), cents(100)]],
    ];
    for (let k = 0; k < 6; k++) {
      const n = 3 + (k % 4);
      const limits = Array.from({ length: n }, () => Math.floor(Math.random() * 60_000));
      cases.push([Math.max(1, Math.floor(limits.reduce((a, b) => a + b, 0) * (0.3 + Math.random() * 0.7))), limits]);
    }
    for (const [total, raw] of cases) {
      const s = await setup(raw.length);
      await s.create(total);
      for (const [i, l] of raw.entries()) await s.chipIn(i, l);
      await s.chip.write.checkBill([1n], s.as(s.people[0]));
      assert.equal(await s.confirm(), true, `${total} from ${raw}`);
      const got = [];
      for (let i = 0; i < raw.length; i++) got.push(await s.mine(i, 'share'));
      assert.deepEqual(got, fairSplit(total, raw.map((l) => Math.min(l, total))), `${total} from ${raw}`);
      assert.equal(got.reduce((a, b) => a + b, 0), total);
    }
  });

  void it('reopens when short, and lets people add more', async () => {
    const s = await setup(3);
    await s.create(cents(300));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    assert.equal(await s.confirm(), false);
    assert.equal((await s.chip.read.getBill([1n])).status, 0);
    await s.chipIn(2, cents(150), '0x');
    assert.equal(await s.mine(2, 'limit'), cents(200));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    assert.equal(await s.confirm(), true);
    assert.equal(await s.mine(2, 'share'), cents(200));
  });
});

void describe('ChipIn security', () => {
  void it('only admits people with a valid, personal invite', async () => {
    const s = await setup(4);
    await s.create(cents(100));
    const forged = privateKeyToAccount(generatePrivateKey());
    const guest = s.people[1].account.address;
    await assert.rejects(s.chipIn(1, 100, '0x'));
    await assert.rejects(s.chipIn(1, 100, await s.invite(guest, 1n, forged)));
    await assert.rejects(s.chipIn(1, 100, await s.invite(guest, 2n)));
    // Someone copying a pending signature cannot use it for themselves.
    await assert.rejects(s.chipIn(1, 100, await s.invite(s.people[2].account.address)));
    await s.chipIn(1, 100);
  });

  void it('keeps limits, shares and totals away from everyone else', async () => {
    const s = await setup(3);
    await s.create(cents(100));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(60));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await assert.rejects(s.mine(1, 'share'), 'shares stay locked until the bill is covered');
    await s.confirm();
    await assert.rejects(s.mine(1, 'limit', s.people[0]));
    await assert.rejects(s.mine(1, 'share', s.people[0]));
    const { total } = await s.chip.read.getBill([1n]);
    const read = (w: typeof s.outsider) => s.fhevm.helpers.decryptUint32({ euint32: total, contractAddress: s.chip.address, userAddress: w.account.address });
    assert.equal(await read(s.people[2]), cents(100));
    await assert.rejects(read(s.outsider));
  });

  void it('never counts money that did not arrive', async () => {
    const s = await setup(3, 'TestConfidentialUSD', 50);
    await s.create(cents(100));
    await s.chipIn(0, cents(90)); // Only 50 available, so nothing moves.
    assert.equal(await s.mine(0, 'limit'), 0);
    assert.equal(await s.balanceOf(s.people[0]), units(50));
    await s.chipIn(1, cents(50));
    await s.chipIn(2, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    assert.equal(await s.confirm(), true);
    assert.equal(await s.mine(0, 'share'), 0);
  });

  void it('rejects a false claim about the answer', async () => {
    const s = await setup(3);
    await s.create(cents(300));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(10));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    const r = await s.answer();
    assert.equal(r.clearValue, false);
    await assert.rejects(s.chip.write.confirm([1n, true, r.checkSignaturesArgs.decryptionProof]));
    await assert.rejects(s.chip.write.confirm([1n, false, '0x']));
  });

  void it('limits checks and stops strangers from using them up', async () => {
    const s = await setup(3);
    await s.create(cents(300));
    for (const i of [0, 1]) await s.chipIn(i, cents(10));
    await assert.rejects(s.chip.write.checkBill([1n], s.as(s.people[0])), 'needs three people');
    await s.chipIn(2, cents(10));
    await assert.rejects(s.chip.write.checkBill([1n], s.as(s.outsider)));
    for (let k = 0; k < 3; k++) {
      await s.chip.write.checkBill([1n], s.as(s.people[0]));
      await s.confirm();
    }
    await assert.rejects(s.chip.write.checkBill([1n], s.as(s.people[0])));
    for (const i of [0, 1, 2]) await s.chip.write.leave([1n], s.as(s.people[i]));
    for (const i of [0, 1, 2]) assert.equal(await s.balanceOf(s.people[i]), units(1000));
  });

  void it('returns everything after leaving, cancelling or a rescue', async () => {
    const s = await setup(3);
    await s.create(cents(100));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(80));
    await s.chip.write.leave([1n], s.as(s.people[1]));
    await assert.rejects(s.chip.write.leave([1n], s.as(s.people[1])));
    await s.chipIn(1, cents(70));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await assert.rejects(s.chip.write.leave([1n], s.as(s.people[1])), 'locked while checking');
    await assert.rejects(s.chip.write.cancel([1n], s.as(s.people[1])));
    await assert.rejects(s.chip.write.rescue([1n], s.as(s.outsider)));
    await s.networkHelpers.time.increase(WINDOW + 3 * DAY + 1);
    await s.chip.write.rescue([1n], s.as(s.outsider));
    for (const i of [0, 1, 2]) await s.chip.write.leave([1n], s.as(s.people[i]));
    for (const i of [0, 1, 2]) assert.equal(await s.balanceOf(s.people[i]), units(1000));
    await assert.rejects(s.chip.write.payOut([1n, s.all]));
  });

  void it('blocks reentry during a payout', async () => {
    const s = await setup(3, 'HostileToken');
    await s.create(cents(90));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await s.confirm();
    const token = await s.viem.getContractAt('HostileToken', s.token.address);
    await token.write.setReentry([s.chip.address, encodeFunctionData({ abi: s.chip.abi, functionName: 'payOut', args: [1n, s.all] })]);
    await s.chip.write.payOut([1n, s.all]);
    assert.equal(await token.read.reentryFailed(), true);
    assert.equal(await s.balanceOf(s.payee), units(90));
  });

  void it('does not let one blocked account trap the others', async () => {
    const s = await setup(3, 'HostileToken');
    const token = await s.viem.getContractAt('HostileToken', s.token.address);
    await s.create(cents(90));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await s.confirm();

    await token.write.setBlocked([s.all[1], true]);
    await assert.rejects(s.chip.write.payOut([1n, s.all]));
    await s.chip.write.payOut([1n, [s.all[0], s.all[2], s.all[0]]]);
    assert.equal(await s.balanceOf(s.payee), units(90));
    assert.equal(await s.balanceOf(s.people[0]), units(970));
    await assert.rejects(s.chip.write.payOut([1n, [s.outsider.account.address]]));
    await token.write.setBlocked([s.all[1], false]);
    await s.chip.write.payOut([1n, [s.all[1]]]);
    assert.equal(await s.balanceOf(s.people[1]), units(970));
  });

  void it('rescues a covered bill whose payee cannot receive', async () => {
    const s = await setup(3, 'HostileToken');
    const token = await s.viem.getContractAt('HostileToken', s.token.address);
    await s.create(cents(90));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await s.confirm();
    await token.write.setBlocked([s.payee.account.address, true]);
    await assert.rejects(s.chip.write.payOut([1n, s.all]));
    await s.networkHelpers.time.increase(WINDOW + 3 * DAY + 1);
    await s.chip.write.rescue([1n]);
    for (const i of [0, 1, 2]) await s.chip.write.leave([1n], s.as(s.people[i]));
    for (const i of [0, 1, 2]) assert.equal(await s.balanceOf(s.people[i]), units(1000));
  });

  void it('cannot be rescued once the payee is paid', async () => {
    const s = await setup(3);
    await s.create(cents(90));
    for (const i of [0, 1, 2]) await s.chipIn(i, cents(50));
    await s.chip.write.checkBill([1n], s.as(s.people[0]));
    await s.confirm();
    await s.chip.write.payOut([1n, []]);
    await s.networkHelpers.time.increase(WINDOW + 3 * DAY + 1);
    await assert.rejects(s.chip.write.rescue([1n]));
    await s.chip.write.payOut([1n, s.all]);
    for (const i of [0, 1, 2]) assert.equal(await s.balanceOf(s.people[i]), units(970));
  });

  void it('stays inside the Zama transaction limits with six people', async () => {
    // Published limits: 20,000,000 HCU in total and 5,000,000 in sequence.
    const s = await setup(6);
    await s.create(cents(500));
    const client = await s.viem.getPublicClient();
    const check = async (label: string, hash: `0x${string}`) => {
      const { gasUsed } = await client.getTransactionReceipt({ hash });
      const { globalHCU, maxHCUDepth } = await s.fhevm.computeTransactionHCU(hash);
      console.log(`${label}: gas ${gasUsed}, HCU ${globalHCU}, depth ${maxHCUDepth}`);
      assert.ok(globalHCU < 20_000_000 && maxHCUDepth < 5_000_000);
    };
    for (let i = 0; i < 5; i++) await s.chipIn(i, cents(40 + i * 60));
    await check('chip in', await s.chipIn(5, cents(300)));
    await check('check bill', await s.chip.write.checkBill([1n], s.as(s.people[0])));
    await s.confirm();
    await check('pay out', await s.chip.write.payOut([1n, s.all]));
  });
});
