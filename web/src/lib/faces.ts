import { bscTestnet as fhe } from '@zama-fhe/sdk/chains';
import { type Abi, type Address, type Hex, bytesToHex, hexToBytes, isAddressEqual, parseAbi, zeroAddress } from 'viem';
import { FACES_DATA } from '../gen/code.ts';
import { CHIPIN, FACES, POTS, facesAbi } from '../gen/contract.ts';
import { faceOf, keepFace, tones } from './cache.ts';
import { reader } from './live.ts';
import { cleanName, newKey, picture, seal, unseal } from './seal.ts';
import { shrink } from './photo.ts';
import { readPass } from './pass.ts';
import type { Kit } from './types.ts';

const acl = parseAbi(['function isAllowed(bytes32 handle, address account) view returns (bool)']);
const ACL = fhe.aclContractAddress as Address;
const live = { address: FACES, abi: facesAbi } as const;

/** Each feature has its own contract. The first person to use one puts it on the network. */
export async function ensure(kit: Kit, address: Address, data: Hex, onStep: (text: string) => void) {
  if (await reader.getCode({ address })) return;
  onStep('Setting this up for everyone. Confirm in your wallet');
  await kit.deploy(data);
}
const exists = async () => Boolean(await reader.getCode({ address: FACES }));

/** Where things stand for a group: photos you may open, photos still closed to you, and whether yours is hidden from someone. */
export interface Table { ready: Address[]; closed: number; hidden: boolean }
export async function look(kit: Kit, people: Address[]): Promise<Table> {
  const none = { ready: [], closed: 0, hidden: false }, all = [...new Set([kit.me, ...people].map((a) => a.toLowerCase() as Address))];
  if (!(await exists())) return none;
  const list = await reader.readContract({ ...live, functionName: 'getFaces', args: [all] });
  const has = list.map((f) => f.data !== zeroAddress);
  // A face that was taken down or replaced must not linger here.
  all.forEach((a, i) => { const was = faceOf(a); if (was && (!has[i] || was.key !== list[i].key)) keepFace(a, null); });
  const others = all.slice(1);
  const asks = [
    ...others.map((_, i) => ({ who: kit.me, key: list[i + 1].key, on: has[i + 1] })),
    ...others.map((a) => ({ who: a, key: list[0].key, on: has[0] })),
  ];
  const wanted = asks.filter((a) => a.on);
  const got = wanted.length ? await reader.multicall({ allowFailure: false, contracts: wanted.map((a) => ({ address: ACL, abi: acl, functionName: 'isAllowed', args: [a.key, a.who] }) as const) }) : [];
  const may = (a: (typeof asks)[number]) => a.on && got[wanted.indexOf(a)];
  const theirs = asks.slice(0, others.length), mine = asks.slice(others.length);
  const ready = all.filter((a, i) => has[i] && (i === 0 || may(theirs[i - 1])) && !faceOf(a));
  return { ready, closed: theirs.filter((a) => a.on && !may(a)).length, hidden: mine.some((a) => a.on && !may(a)) };
}

/** Opens photos you are allowed to see. One signature covers bills, pots and photos. */
export async function open(kit: Kit, who: Address[]) {
  if (!who.length) return;
  await permit(kit);
  const list = await reader.readContract({ ...live, functionName: 'getFaces', args: [who] });
  const keys = await kit.sdk.decryption.decryptValues(list.map((f) => ({ encryptedValue: f.key, contractAddress: FACES })));
  await Promise.all(who.map(async (a, i) => {
    const bytes = await reader.readContract({ ...live, functionName: 'sealedFace', args: [a] });
    // One damaged photo must not stop the rest.
    const face = await unseal(BigInt((keys as Record<Hex, bigint>)[list[i].key]), hexToBytes(bytes)).catch(() => ({ name: '', photo: '' }));
    keepFace(a, { key: list[i].key, ...face });
  }));
}
export const permit = (kit: Kit) => kit.sdk.permits.grantPermit([CHIPIN, POTS, FACES]);
export const signed = (kit: Kit) => kit.sdk.permits.hasPermit([CHIPIN, POTS, FACES]).catch(() => false);

export async function save(kit: Kit, name: string, photo: Uint8Array, bills: number[], onStep: (text: string) => void) {
  await ensure(kit, FACES, FACES_DATA, onStep);
  onStep('Sealing your photo');
  await kit.ready();
  const secret = newKey(), sealed = await seal(secret, name, photo);
  const { encryptedValues, inputProof } = await kit.sdk.encrypt({ values: [{ value: secret, type: 'euint128' }], contractAddress: FACES, userAddress: kit.me });
  onStep('Confirm in your wallet');
  await kit.tx(FACES, facesAbi as unknown as Abi, 'save', [bytesToHex(sealed), encryptedValues[0], inputProof, bills.slice(0, 10).map(BigInt)]);
  const [{ key }] = await reader.readContract({ ...live, functionName: 'getFaces', args: [[kit.me]] });
  keepFace(kit.me, { key, name: cleanName(name), photo: picture(photo) });
}
/** Lets the people on a bill see who a guest is: the name they typed, sealed with the pattern drawn from their account. */
export async function sayWho(kit: Kit, bill: number, onStep: (text: string) => void) {
  const pass = readPass();
  if (!pass?.name) return;
  if (faceOf(kit.me)) return introduce(kit, bill, onStep);
  const { deep, pale, turn, wide } = tones(kit.me), canvas = document.createElement('canvas'), size = canvas.width = canvas.height = 96, c = canvas.getContext('2d')!;
  c.fillStyle = deep; c.fillRect(0, 0, size, size);
  for (const [from, to, color] of [[turn, turn + wide, pale], [turn + wide + 0.5, turn + wide + 1.6, 'rgb(255 255 255 / .35)']] as const) { c.fillStyle = color; c.beginPath(); c.moveTo(size / 2, size / 2); c.arc(size / 2, size / 2, size, from, to); c.fill(); }
  const blob = await new Promise<Blob | null>((done) => { canvas.toBlob(done); });
  if (blob) await save(kit, pass.name, await shrink(blob), [bill], onStep);
}
export async function introduce(kit: Kit, bill: number, onStep: (text: string) => void) {
  onStep('Confirm in your wallet');
  await kit.tx(FACES, facesAbi as unknown as Abi, 'introduce', [BigInt(bill)], bill);
}
export async function remove(kit: Kit) {
  await kit.tx(FACES, facesAbi as unknown as Abi, 'remove', []);
  keepFace(kit.me, null);
}
/** What a stranger gets: the sealed bytes, read back from the chain. */
export async function strangerSees(who: string) {
  if (!(await exists())) return null;
  const bytes = await reader.readContract({ ...live, functionName: 'sealedFace', args: [who as Address] });
  return bytes === '0x' ? null : hexToBytes(bytes);
}
export const isMe = (a: string, b: string) => isAddressEqual(a as Address, b as Address);
