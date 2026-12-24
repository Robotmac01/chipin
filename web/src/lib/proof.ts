import { bscTestnet as fhe } from '@zama-fhe/sdk/chains';
import { type Address, type Hex, getContractAddress, isAddressEqual, parseAbi, sliceHex } from 'viem';
import { CREATOR, DATA, FACES_DATA, PLANS_DATA, POTS_DATA } from '../gen/code.ts';
import { CHIPIN, FACES, PLANS, POTS, chipInAbi } from '../gen/contract.ts';
import { reader } from './live.ts';

/** Zama's access list. It decides who may open each encrypted number, and anyone can read it. */
const ACL = fhe.aclContractAddress as Address;
const acl = parseAbi(['function isAllowed(bytes32 handle, address account) view returns (bool)', 'function isAllowedForDecryption(bytes32 handle) view returns (bool)']);
const none = `0x${'0'.repeat(64)}`;

const CONTRACTS = [['Bills', CHIPIN, DATA], ['Plans', PLANS, PLANS_DATA], ['Pots', POTS, POTS_DATA], ['Faces', FACES, FACES_DATA]] as const;
/** Works out where each contract must live from its exact code, and checks that it does. */
export const sameCode = () => Promise.all(CONTRACTS.map(async ([name, address, data]) => {
  const code = await reader.getCode({ address });
  const expected = getContractAddress({ opcode: 'CREATE2', from: CREATOR, salt: sliceHex(data, 0, 32), bytecode: sliceHex(data, 32) });
  return { name, address, state: !isAddressEqual(expected, address) ? 'Does not match' : code ? 'Matches' : 'Starts with its first user' };
}));
export const newest = async () => Number(await reader.readContract({ address: CHIPIN, abi: chipInAbi, functionName: 'billCount' }));

export interface Item { what: string; owner?: Address; handle: Hex; everyone: boolean; organiser: boolean; ownerCan: boolean; others: number }
export interface Public { id: number; title: string; status: number; people: number; organiser: Address; payee: Address; items: Item[] }

/** Reads a bill the way a stranger would, then asks the access list who can open each number. */
export async function readPublic(id: number): Promise<Public> {
  const b = await reader.readContract({ address: CHIPIN, abi: chipInAbi, functionName: 'getBill', args: [BigInt(id)] });
  if (!b.title) throw new Error('There is no bill with that number.');
  const persons = await Promise.all(b.people.map((who) => reader.readContract({ address: CHIPIN, abi: chipInAbi, functionName: 'getPerson', args: [BigInt(id), who] })));
  const found: { what: string; owner?: Address; handle: Hex }[] = [
    { what: 'Total', handle: b.total },
    { what: 'Outcome', handle: b.covered },
    ...persons.flatMap((p, i) => [{ what: `Limit ${i + 1}`, owner: b.people[i], handle: p.limit }, { what: `Share ${i + 1}`, owner: b.people[i], handle: p.share }]),
  ].filter((x) => x.handle !== none);
  const people = [...new Set([b.organiser, ...b.people])];
  const contracts = found.flatMap((x) => [
    { address: ACL, abi: acl, functionName: 'isAllowedForDecryption', args: [x.handle] } as const,
    ...people.map((who) => ({ address: ACL, abi: acl, functionName: 'isAllowed', args: [x.handle, who] }) as const),
  ]);
  const answers = (await reader.multicall({ contracts, allowFailure: false })) as boolean[];
  const width = people.length + 1;
  const items = found.map((x, i) => {
    const [everyone, ...can] = answers.slice(i * width, (i + 1) * width);
    const may = (a: Address) => can[people.indexOf(a)];
    return { ...x, everyone, organiser: may(b.organiser), ownerCan: x.owner ? may(x.owner) : false, others: people.filter((a) => a !== x.owner && may(a)).length };
  });
  return { id, title: b.title, status: b.status, people: b.people.length, organiser: b.organiser, payee: b.payee, items };
}
