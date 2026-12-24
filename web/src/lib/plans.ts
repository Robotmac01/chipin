import { type Abi, type Address, type Hex, decodeEventLog, isAddressEqual } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { PLANS_DATA } from '../gen/code.ts';
import { PLANS, plansAbi } from '../gen/contract.ts';
import { ensure } from './faces.ts';
import { getInvite, linkFor, saveInvite } from './invites.ts';
import { reader } from './live.ts';
import { MAX_TOTAL } from './money.ts';
import { know } from './known.ts';
import { needed } from './soon.ts';
import type { Kit } from './types.ts';

export type PlanStatus = 'open' | 'checking' | 'decided' | 'cancelled';
export interface Option { name: string; price: number }
/** pick counts from one. Zero means nothing on the list suits everyone. */
export interface Plan { id: number; title: string; youOrganise: boolean; status: PlanStatus; pick: number; deadline: number; options: Option[]; people: Address[]; joined: boolean; invited: boolean }
const STATUS: PlanStatus[] = ['open', 'checking', 'decided', 'cancelled'];
const NONE = `0x${'0'.repeat(64)}`, scope = PLANS.toLowerCase(), abi = plansAbi as unknown as Abi, live = { address: PLANS, abi: plansAbi } as const;
const raw = (id: number) => reader.readContract({ ...live, functionName: 'getPlan', args: [BigInt(id)] });

export async function getPlan(me: string, id: number): Promise<Plan> {
  const p = await raw(id);
  if (!p.title) throw new Error('This plan does not exist.');
  const same = (a: string) => isAddressEqual(a as Address, me as Address);
  return {
    id, title: p.title, youOrganise: same(p.organiser), status: STATUS[p.status], pick: p.pick, deadline: Number(p.deadline),
    options: p.names.map((name, i) => ({ name, price: p.prices[i] })), people: [...p.people], joined: p.people.some(same), invited: getInvite(scope, id) !== null,
  };
}
export async function listPlans(me: string): Promise<Plan[]> {
  if (!(await reader.getCode({ address: PLANS }))) return [];
  const ids = await reader.readContract({ ...live, functionName: 'plansOf', args: [me as Address] });
  return (await Promise.all(ids.map((id) => getPlan(me, Number(id))))).reverse();
}
export async function createPlan(kit: Kit, plan: { title: string; options: Option[]; window: number }, onStep: (text: string) => void) {
  await ensure(kit, PLANS, PLANS_DATA, onStep);
  const secret = generatePrivateKey(), sorted = [...plan.options].sort((a, b) => a.price - b.price);
  onStep('Confirm in your wallet');
  const { logs } = await kit.tx(PLANS, abi, 'createPlan', [plan.title, sorted.map((o) => o.name), sorted.map((o) => o.price), privateKeyToAccount(secret).address, plan.window]);
  for (const log of logs) {
    if (!isAddressEqual(log.address, PLANS)) continue;
    const event = decodeEventLog({ abi: plansAbi, data: log.data, topics: log.topics });
    if (event.eventName === 'PlanCreated') { const id = Number(event.args.id); saveInvite(scope, id, secret); return id; }
  }
  throw new Error('The plan was created, but its link could not be read. Check your plans.');
}
/** Seals your budget on this device, then stores it. Nothing is paid. */
export async function answer(kit: Kit, id: number, cents: number, onStep: (text: string) => void) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_TOTAL) throw new Error('That amount is not valid.');
  const sealed = kit.seal(PLANS, cents);
  sealed.catch(() => {});
  const p = await getPlan(kit.me, id);
  let invite: Hex = '0x';
  if (!p.joined) {
    const secret = getInvite(scope, id);
    if (!secret) throw new Error('You need the invite link for this plan.');
    invite = await privateKeyToAccount(secret).signTypedData({
      domain: { name: 'ChipInPlans', version: '1', chainId: 97, verifyingContract: PLANS },
      types: { Invite: [{ name: 'planId', type: 'uint256' }, { name: 'guest', type: 'address' }] },
      primaryType: 'Invite', message: { planId: BigInt(id), guest: kit.me },
    });
  }
  onStep('Sealing your budget');
  const [handle, proof] = await sealed;
  onStep('Confirm in your wallet');
  await kit.tx(PLANS, abi, 'answer', [BigInt(id), handle, proof, invite]);
  await reader.readContract({ ...live, functionName: 'budgetOf', args: [BigInt(id), kit.me] }).then((h) => know(h, { cents }), () => {});
}
export async function myBudget(kit: Kit, id: number): Promise<number | null> {
  const sealed = await reader.readContract({ ...live, functionName: 'budgetOf', args: [BigInt(id), kit.me] });
  if (sealed === NONE) return null;
  return (await kit.open([sealed], PLANS))[sealed] ?? null;
}
/** Compares the sealed budgets, then records the one answer with its proof. */
export async function decide(kit: Kit, id: number, onStep: (text: string) => void) {
  if ((await getPlan(kit.me, id)).status === 'open') { onStep('Comparing sealed budgets'); await kit.tx(PLANS, abi, 'ask', [BigInt(id)]); }
  onStep('Proving the answer');
  const { result } = await raw(id), { clearValues, decryptionProof } = await needed(kit.sdk.decryption.decryptPublicValues([result]));
  const pick = Number(clearValues[result]);
  if (!Number.isInteger(pick)) throw new Error('The answer has not arrived yet. Try again in a moment.');
  await kit.tx(PLANS, abi, 'confirm', [BigInt(id), pick, decryptionProof]);
}
export const cancel = (kit: Kit, id: number) => kit.tx(PLANS, abi, 'cancel', [BigInt(id)]);
export const planLink = (id: number) => { const secret = getInvite(scope, id); return secret && linkFor(id, secret, 'pick'); };
