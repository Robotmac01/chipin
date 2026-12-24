import type { Known } from './known.ts';
import type { ZamaSDK } from '@zama-fhe/sdk';
import type { Abi, Address, Hex, TransactionReceipt } from 'viem';

/** Paid means settled: either the payee has the total, or the limits fell short and everyone was refunded. Only people on the bill can open which. */
export type Status = 'open' | 'paying' | 'paid' | 'cancelled';

export interface Bill {
  id: number;
  title: string;
  youOrganise: boolean;
  payee: string;
  status: Status;
  deadline: number;
  people: { address: string; name: string; you: boolean }[];
  joined: boolean;
  invited: boolean;
}

/** Cents. Only you can decrypt these. */
export interface Mine {
  total: number | null;
  limit: number;
  share: number | null;
  /** Whether the limits covered the bill. */
  covered: boolean | null;
}

export interface NewBill { title: string; total: number; payee: string; window: number }

export type Step = 'Working out the split' | 'Settling the bill';

/** What the photo and pot features need from the connected wallet. */
export interface Kit {
  me: Address;
  sdk: ZamaSDK;
  /** Tries the call first, sends it with a tested amount of gas, and waits for the network. */
  tx(address: Address, abi: Abi, functionName: string, args: readonly unknown[], bill?: number): Promise<TransactionReceipt>;
  /** Your sealed balance as it is on chain. */
  held(blockNumber?: bigint): Promise<Hex>;
  /** Whether you have this much. Undefined when nobody can say yet. */
  enough(cents: number): Promise<boolean | undefined>;
  /** Files your new balance after your own payment. */
  moved(before: Hex, change: number, blockNumber: bigint, loose?: boolean): Promise<void>;
  /** Opens sealed numbers, asking Zama only for the ones this device does not know. */
  open(sealed: readonly Hex[], contract: Address): Promise<Record<Hex, number>>;
  /** Lets a contract collect only when you act, until the time given. */
  allow(spender: Address, until: number): Promise<void>;
  ready(): Promise<void>;
  /** Seals an amount for one contract. */
  seal(contract: Address, value: number): Promise<readonly [Hex, Hex]>;
  /** Starts sealing before the button is pressed. */
  ahead(contract: Address, value: number): void;
  /** Sends a transaction that puts a contract on the network. */
  deploy(data: Hex): Promise<void>;
  changed(): void;
}

export interface Api {
  account: string;
  kit: Kit;
  /** Fetches the encryption files early, so the first tap is quick. */
  prepare(): Promise<void>;
  /** Starts sealing an amount for a bill while it is being typed. */
  ahead(cents: number): void;
  list(): Promise<Bill[]>;
  get(id: number): Promise<Bill>;
  mine(id: number): Promise<Mine>;
  balance(): Promise<number>;
  /** Your balance if this device can tell without asking Zama. */
  known(): Promise<Known | undefined>;
  addTestMoney(): Promise<void>;
  /** Sends test dollars to a friend. The amount is encrypted. Returns the transaction. */
  send(to: string, cents: number): Promise<string>;
  create(bill: NewBill, onStep?: (text: string) => void): Promise<number>;
  chipIn(id: number, cents: number): Promise<void>;
  leave(id: number): Promise<void>;
  cancel(id: number): Promise<void>;
  rescue(id: number): Promise<void>;
  /** Runs whatever is left to do. It never waits for a decryption. */
  split(id: number, onStep: (step: Step) => void): Promise<void>;
  inviteLink(id: number): string | null;
  subscribe(listener: () => void): () => void;
}

export const MAX_PEOPLE = 6;
export const MIN_PEOPLE = 3;
export const RESCUE_DELAY = 3 * 86400;
