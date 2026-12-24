import { type Known, know, recall } from './known.ts';
import { needed } from './soon.ts';
import { type Abi, type Address, type Hex, decodeEventLog, isAddress, isAddressEqual } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { POTS_DATA } from '../gen/code.ts';
import { POTS, potsAbi } from '../gen/contract.ts';
import { ensure } from './faces.ts';
import { getInvite, linkFor, saveInvite } from './invites.ts';
import { reader } from './live.ts';
import { MAX_TOTAL } from './money.ts';
import type { Kit } from './types.ts';

export type PotStatus = 'open' | 'checking' | 'reached' | 'paid' | 'cancelled';
export interface Pot { id: number; title: string; organiser: string; payee: string; youOrganise: boolean; youGetIt: boolean; status: PotStatus; checks: number; goal: number; deadline: number; people: Address[]; joined: boolean; invited: boolean }
const STATUS: PotStatus[] = ['open', 'checking', 'reached', 'paid', 'cancelled'];
const NONE = `0x${'0'.repeat(64)}`, scope = POTS.toLowerCase(), abi = potsAbi as unknown as Abi;
const live = { address: POTS, abi: potsAbi } as const;
const raw = (id: number) => reader.readContract({ ...live, functionName: 'getPot', args: [BigInt(id)] });

export async function getPot(me: string, id: number): Promise<Pot> {
  const p = await raw(id);
  if (!p.title) throw new Error('This pot does not exist.');
  const same = (a: string) => isAddressEqual(a as Address, me as Address);
  return {
    id, title: p.title, organiser: p.organiser, payee: p.payee, youOrganise: same(p.organiser), youGetIt: same(p.payee), status: STATUS[p.status], checks: p.checks, goal: p.goal,
    deadline: Number(p.deadline), people: [...p.people], joined: p.people.some(same), invited: getInvite(scope, id) !== null,
  };
}
export async function listPots(me: string): Promise<Pot[]> {
  if (!(await reader.getCode({ address: POTS }))) return [];
  const ids = await reader.readContract({ ...live, functionName: 'potsOf', args: [me as Address] });
  return (await Promise.all(ids.map((id) => getPot(me, Number(id))))).reverse();
}
export async function createPot(kit: Kit, pot: { title: string; payee: string; window: number; goal: number }, onStep: (text: string) => void) {
  if (!isAddress(pot.payee)) throw new Error('Enter a full wallet address for the person who gets it.');
  await ensure(kit, POTS, POTS_DATA, onStep);
  const secret = generatePrivateKey();
  onStep('Confirm in your wallet');
  const { logs } = await kit.tx(POTS, abi, 'createPot', [pot.title, pot.payee, privateKeyToAccount(secret).address, pot.window, pot.goal]);
  for (const log of logs) {
    if (!isAddressEqual(log.address, POTS)) continue;
    const event = decodeEventLog({ abi: potsAbi, data: log.data, topics: log.topics });
    if (event.eventName === 'PotCreated') { const id = Number(event.args.id); saveInvite(scope, id, secret); return id; }
  }
  throw new Error('The pot was created, but its link could not be read. Check your pots.');
}
export async function give(kit: Kit, id: number, cents: number, onStep: (text: string) => void) {
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_TOTAL) throw new Error('That amount is not valid.');
  const sealed = kit.seal(POTS, cents);
  sealed.catch(() => {});
  if ((await kit.enough(cents)) === false) throw new Error('Your balance is too low. Add test dollars or enter less.');
  const p = await getPot(kit.me, id);
  let invite: Hex = '0x';
  if (!p.joined) {
    const secret = getInvite(scope, id);
    if (!secret) throw new Error('You need the invite link for this pot.');
    invite = await privateKeyToAccount(secret).signTypedData({
      domain: { name: 'ChipInPots', version: '1', chainId: 97, verifyingContract: POTS },
      types: { Invite: [{ name: 'potId', type: 'uint256' }, { name: 'guest', type: 'address' }] },
      primaryType: 'Invite', message: { potId: BigInt(id), guest: kit.me },
    });
  }
  onStep('Allow this pot to collect your gift');
  await kit.allow(POTS, p.deadline + 3600);
  onStep('Sealing your gift');
  const [handle, proof] = await sealed;
  onStep('Confirm in your wallet');
  const gift = () => reader.readContract({ ...live, functionName: 'giftOf', args: [BigInt(id), kit.me] });
  const [before, was] = await Promise.all([kit.held(), p.joined ? gift().then((h) => recall(h)) : ({ cents: 0 } as Known)]);
  const { blockNumber } = await kit.tx(POTS, abi, 'give', [BigInt(id), handle, proof, invite]);
  // A pot takes up to its cap from one person. Past that, the exact figure comes from Zama.
  const sure = was && !was.least && was.cents + cents <= MAX_TOTAL, had = recall(before);
  await kit.moved(before, -cents, blockNumber, !sure);
  if (sure && had && had.cents >= cents) await gift().then((h) => know(h, { cents: was.cents + cents }), () => {});
}
/** Your own gift, and the sum if the pot was for you and has been paid. */
export async function openPot(kit: Kit, p: Pot): Promise<{ gift: number | null; sum: number | null }> {
  const [gift, { sum }] = await Promise.all([reader.readContract({ ...live, functionName: 'giftOf', args: [BigInt(p.id), kit.me] }), raw(p.id)]);
  const wanted = [p.joined && gift, p.youGetIt && p.status === 'paid' && sum].filter((h): h is Hex => Boolean(h) && h !== NONE);
  const values = await kit.open(wanted, POTS), read = (h: Hex) => values[h] ?? null;
  return { gift: read(gift), sum: read(sum) };
}
/** Does whatever is left: asks if the goal is reached, proves the answer, then pays. Returns false when it is not. */
export async function finish(kit: Kit, id: number, onStep: (text: string) => void) {
  let p = await getPot(kit.me, id);
  if (p.goal && p.status === 'open') { onStep('Checking the goal'); await kit.tx(POTS, abi, 'check', [BigInt(id)]); p = await getPot(kit.me, id); }
  if (p.status === 'checking') {
    onStep('Proving the answer');
    const { reached } = await raw(id);
    const { clearValues, decryptionProof } = await needed(kit.sdk.decryption.decryptPublicValues([reached]));
    const yes = Boolean(clearValues[reached]);
    await kit.tx(POTS, abi, 'confirm', [BigInt(id), yes, decryptionProof]);
    if (!yes) return false;
  }
  onStep('Paying the pot out');
  await kit.tx(POTS, abi, 'payOut', [BigInt(id)]);
  return true;
}
export const act = (kit: Kit, what: 'takeBack' | 'cancel' | 'rescue', id: number) => kit.tx(POTS, abi, what, [BigInt(id)]);
export const potLink = (id: number) => { const secret = getInvite(scope, id); return secret && linkFor(id, secret, 'gift'); };
