import { ZamaSDK } from '@zama-fhe/sdk';
import { bscTestnet as bscTestnetFhe } from '@zama-fhe/sdk/chains';
import { createConfig } from '@zama-fhe/sdk/viem';
import { web } from '@zama-fhe/sdk/web';
import { type Abi, type Address, type Hex, type WalletClient, createPublicClient, createWalletClient, custom, decodeEventLog, http, isAddress, isAddressEqual, parseAbi } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { CHIPIN as chip, CREATOR, chipInAbi } from '../gen/contract.ts';
import { getInvite, linkFor, saveInvite } from './invites.ts';
import { soon } from './soon.ts';
import { MAX_TOTAL } from './money.ts';
import { keepReceipt } from './receipts.ts';
import type { Api, Bill, Kit, Status } from './types.ts';
import { RPC, chosen, refused, remember, toNetwork } from './wallet.ts';

const CUSDC = '0xbD875FBC6048461f703691793049Da082CeF9e78';
export const USDC = '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc';
export const network = { ...bscTestnet, rpcUrls: { default: { http: [RPC] } } };
export const reader = createPublicClient({ chain: network, transport: http(RPC) });

const STATUS: Status[] = ['open', 'checking', 'paying', 'paid', 'cancelled'];
const ZERO = `0x${'0'.repeat(64)}`;
const TEST_AMOUNT = 500_000_000n;
const mockAbi = parseAbi(['function mint(address to, uint256 amount)']);
const toCents = (units: bigint) => Number(units / 10_000n);

export async function openWallet(onStep?: (text: string) => void, id?: string) {
  const choice = chosen(id);
  if (!choice) throw new Error('No wallet was found. Open this page inside your wallet app.');
  const { provider } = choice;
  onStep?.('Approve the connection in your wallet');
  const [me] = await provider.request({ method: 'eth_requestAccounts' });
  if (!me) throw new Error('Your wallet did not share an account. Unlock it, then try again.');
  remember(choice.id);
  await toNetwork(provider, onStep);
  return { provider, me, wallet: createWalletClient({ account: me, chain: network, transport: custom(provider) }) };
}

export function openSdk(wallet: WalletClient) {
  return new ZamaSDK(createConfig({
    chains: [{ ...bscTestnetFhe, network: RPC }], publicClient: reader, walletClient: wallet, relayers: { [bscTestnetFhe.id]: web({ offloadTimeouts: { spawn: 180_000, init: 300_000 } }) },
  }));
}

/** Downloads the encryption files ahead of time. They are large, and phones can be slow. */
export async function fetchTools(sdk: ZamaSDK) {
  const file = document.querySelector<HTMLMetaElement>('meta[name="encryptor"]')?.content;
  await Promise.all([file && fetch(file).then((r) => r.arrayBuffer()), sdk.relayer.fetchFheEncryptionKeyBytes()]);
}

export async function connect(onStep?: (text: string) => void, id?: string): Promise<Api> {
  const { provider, me, wallet } = await openWallet(onStep, id);
  const publicClient = reader;
  // A different account means different permissions, so start clean. The network is checked before each payment.
  const events = provider as unknown as { on?: (name: string, run: (value: unknown) => void) => void };
  events.on?.('accountsChanged', (all) => { if (Array.isArray(all) && all[0] && String(all[0]).toLowerCase() !== me.toLowerCase()) location.reload(); });

  const sdk = openSdk(wallet);
  const token = sdk.createWrappedToken(CUSDC);
  const scope = chip.toLowerCase();
  let ready: Promise<void> | undefined;
  const prepare = () => (ready ??= fetchTools(sdk).catch(() => { ready = undefined; }));
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((l) => l());
  const timer = setInterval(changed, 7000);
  addEventListener('pagehide', () => clearInterval(timer));

  async function tx(address: Address, abi: Abi, functionName: string, args: readonly unknown[], bill = 0) {
    await toNetwork(provider);
    const { request } = await publicClient.simulateContract({ address, abi, functionName, args, account: me } as never);
    // Some wallets guess the gas badly for encrypted work, so give them a tested figure.
    const gas = ((await publicClient.estimateContractGas({ address, abi, functionName, args, account: me } as never)) * 13n) / 10n;
    const hash = await wallet.writeContract({ ...(request as object), gas } as never);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error('The transaction failed. Nothing was moved.');
    keepReceipt(me, hash, functionName, bill);
    changed();
    return receipt;
  }
  const send = (functionName: string, args: readonly unknown[]) => tx(chip, chipInAbi as unknown as Abi, functionName, args, functionName === 'createBill' ? 0 : Number(args[0]));
  const kit: Kit = {
    me, sdk, tx, changed, ready: prepare,
    balance: async () => toCents(await token.balanceOf(me)),
    async allow(spender, until) { if (!(await token.isOperator(me, spender))) await token.setOperator(spender, until); },
    async deploy(data) {
      await toNetwork(provider);
      const gas = ((await publicClient.estimateGas({ account: me, to: CREATOR, data })) * 12n) / 10n;
      const receipt = await publicClient.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ to: CREATOR, data, gas }) });
      if (receipt.status !== 'success') throw new Error('The network turned this down. Try again.');
    },
  };
  async function encrypt(value: number) {
    if (!Number.isSafeInteger(value) || value < 0 || value > MAX_TOTAL) throw new Error('That amount is not valid.');
    const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value: BigInt(value), type: 'euint32' }], contractAddress: chip, userAddress: me });
    return [encryptedValues[0], inputProof] as const;
  }
  const readBill = (id: number) => publicClient.readContract({ address: chip, abi: chipInAbi, functionName: 'getBill', args: [BigInt(id)] });
  const readPerson = (id: number) => publicClient.readContract({ address: chip, abi: chipInAbi, functionName: 'getPerson', args: [BigInt(id), me] });

  async function get(id: number): Promise<Bill> {
    const b = await readBill(id);
    if (!b.title) throw new Error('This bill does not exist.');
    const people = b.people.map((address) => {
      const you = isAddressEqual(address, me);
      return { address, you, name: you ? 'You' : `${address.slice(0, 5)}..${address.slice(-3)}` };
    });
    const joined = people.some((p) => p.you), invited = getInvite(scope, id) !== null;
    if (invited && !joined && STATUS[b.status] === 'open') void prepare();
    return {
      id, title: b.title, payee: b.payee, youOrganise: isAddressEqual(b.organiser, me), status: STATUS[b.status], checks: b.checks,
      deadline: Number(b.deadline), people, joined, invited,
    };
  }

  return {
    account: me,
    kit,
    get,
    prepare,
    async list() {
      const ids = await publicClient.readContract({ address: chip, abi: chipInAbi, functionName: 'billsOf', args: [me] });
      return (await Promise.all(ids.map((id) => get(Number(id))))).reverse();
    },
    async mine(id) {
      const [b, p] = await Promise.all([readBill(id), readPerson(id)]);
      const canSeeTotal = p.joined || isAddressEqual(b.organiser, me);
      const canSeeShare = p.joined && (STATUS[b.status] === 'paying' || STATUS[b.status] === 'paid');
      const wanted = [canSeeTotal && b.total, p.joined && p.limit, canSeeShare && p.share].filter((h): h is Hex => Boolean(h) && h !== ZERO);
      const values = wanted.length ? await sdk.decryption.decryptValues(wanted.map((encryptedValue) => ({ encryptedValue, contractAddress: chip }))) : {};
      const read = (h: Hex) => Number((values as Record<Hex, unknown>)[h] ?? 0);
      return { total: canSeeTotal ? read(b.total) : null, limit: p.joined ? read(p.limit) : 0, share: canSeeShare ? read(p.share) : null };
    },
    balance: async () => toCents(await token.balanceOf(me)),
    async addTestMoney() {
      await toNetwork(provider);
      const { request } = await publicClient.simulateContract({ address: USDC, abi: mockAbi, functionName: 'mint', args: [me, TEST_AMOUNT], account: me });
      await publicClient.waitForTransactionReceipt({ hash: await wallet.writeContract(request) });
      const { txHash } = await token.shield(TEST_AMOUNT);
      keepReceipt(me, txHash, 'fund');
      changed();
    },
    async send(to, cents) {
      if (!isAddress(to)) throw new Error('Enter a full wallet address.');
      if (isAddressEqual(to, me)) throw new Error('That is your own address.');
      if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_TOTAL) throw new Error('That amount is not valid.');
      await toNetwork(provider);
      await prepare();
      const funds = await soon(token.balanceOf(me));
      if (funds !== undefined && toCents(funds) < cents) throw new Error('Your balance is too low. Add test dollars or enter less.');
      const { txHash } = await token.confidentialTransfer(to, BigInt(cents) * 10_000n);
      keepReceipt(me, txHash, 'send');
      changed();
      return txHash;
    },
    async create({ title, total, payee, window }, onStep) {
      if (!isAddress(payee)) throw new Error('Enter a full wallet address for the person being paid.');
      const secret = generatePrivateKey();
      onStep?.('Getting ready');
      await prepare();
      onStep?.('Encrypting the total');
      const [handle, proof] = await encrypt(total);
      onStep?.('Confirm in your wallet');
      const receipt = await send('createBill', [title, payee, privateKeyToAccount(secret).address, window, handle, proof]);
      for (const log of receipt.logs) {
        if (!isAddressEqual(log.address, chip)) continue;
        const event = decodeEventLog({ abi: chipInAbi, data: log.data, topics: log.topics });
        if (event.eventName === 'BillCreated') {
          const id = Number(event.args.id);
          saveInvite(scope, id, secret);
          return id;
        }
      }
      throw new Error('The bill was created, but its link could not be read. Check your bills.');
    },
    async chipIn(id, cents) {
      await toNetwork(provider);
      const [b, p] = await Promise.all([readBill(id), readPerson(id)]);
      let invite: Hex = '0x';
      if (!p.joined) {
        const secret = getInvite(scope, id);
        if (!secret) throw new Error('You need the invite link for this bill.');
        invite = await privateKeyToAccount(secret).signTypedData({
          domain: { name: 'ChipIn', version: '1', chainId: bscTestnet.id, verifyingContract: chip },
          types: { Invite: [{ name: 'billId', type: 'uint256' }, { name: 'guest', type: 'address' }] },
          primaryType: 'Invite', message: { billId: BigInt(id), guest: me },
        });
      }
      // The contract takes nothing you do not have. These checks only explain why, so a slow answer never blocks anyone.
      const limit = async (h: Hex) => Number((await sdk.decryption.decryptValues([{ encryptedValue: h, contractAddress: chip }]))[h] ?? 0);
      const before = p.joined ? await soon(limit(p.limit)) : 0, funds = await soon(token.balanceOf(me));
      if (funds !== undefined && toCents(funds) < cents) throw new Error('Your balance is too low for that limit. Add test money or enter less.');
      // Permission ends one hour after the deadline, and the contract only collects when you chip in.
      if (!(await token.isOperator(me, chip))) await token.setOperator(chip, Number(b.deadline) + 3600);
      const [handle, proof] = await encrypt(cents);
      await send('chipIn', [BigInt(id), handle, proof, invite]);
      const after = await readPerson(id);
      const held = await soon(limit(after.limit));
      if (held !== undefined && before !== undefined && held <= before) throw new Error('No money arrived, so your limit did not change. Check your balance and try again.');
    },
    async leave(id) { await send('leave', [BigInt(id)]); },
    async cancel(id) { await send('cancel', [BigInt(id)]); },
    async rescue(id) { await send('rescue', [BigInt(id)]); },
    async split(id, onStep) {
      let b = await readBill(id);
      if (STATUS[b.status] === 'open') {
        onStep('Working out the split');
        await send('checkBill', [BigInt(id)]);
        b = await readBill(id);
      }
      if (STATUS[b.status] === 'checking') {
        onStep('Checking the answer');
        const { clearValues, decryptionProof } = await sdk.decryption.decryptPublicValues([b.covered]);
        const covered = Boolean(clearValues[b.covered]);
        await send('confirm', [BigInt(id), covered, decryptionProof]);
        if (!covered) return false;
        b = await readBill(id);
      }
      if (STATUS[b.status] === 'paying') {
        onStep('Paying the bill');
        await send('payOut', [BigInt(id), b.people]);
      }
      return true;
    },
    inviteLink(id) { const secret = getInvite(scope, id); return secret && linkFor(id, secret); },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
  };
}

const REASONS: Record<string, string> = {
  FeeHelpBusy: 'Chip In could not cover the network fee just now. Try again in a minute.',
  FeeLimitReached: 'Too many new accounts today. Try again tomorrow, or connect a wallet.',
  InvalidInvite: 'This invite does not match. Ask for a new link.',
  BillFull: 'This bill already has six people.',
  PotFull: 'This pot already has thirty people.',
  NotOnBill: 'Only people on this bill can do that.',
  InvalidFace: 'That photo could not be saved. Choose a different one.',
  TooFewPeople: 'It needs at least three people, so nobody can be singled out.',
  StillOpen: 'Only the organiser can do this before the deadline.',
  DeadlinePassed: 'The deadline has passed.',
  NoChecksLeft: 'All three tries are used. You can take your money back.',
  TooEarly: 'Money can be unlocked three days after the deadline.',
  NotOrganiser: 'Only the organiser can do this.',
  WrongStatus: 'This has moved on. Refresh to see where it is.',
  InvalidSettings: 'Check the details and try again.',
  HCUBlockLimitExceeded: 'The network is busy with encrypted work. Try again in a minute.',
};

export function explain(error: unknown): string {
  const text = String((error as { shortMessage?: string })?.shortMessage ?? (error as Error)?.message ?? error);
  const full = `${text} ${String((error as { cause?: unknown })?.cause ?? '')}`;
  for (const [key, reason] of Object.entries(REASONS)) if (full.includes(key)) return reason;
  if ((error as { code?: number })?.code === -32002 || /already (pending|processing)/i.test(full)) return 'Your wallet already has a request open. Open your wallet to finish or close it, then try again.';
  if (refused(error) || /reject|denied/i.test(full)) return 'You cancelled this in your wallet.';
  if (/insufficient funds|exceeds the balance/i.test(full)) return 'You need a little test BNB for the network fee.';
  const code = String((error as { code?: unknown })?.code ?? '');
  if (/ENCRYPT/.test(code)) return 'Your amount could not be encrypted, so nothing was sent. Try again, or open Help and check your connection.';
  if (/RELAYER|DECRYPT/.test(code)) return 'The privacy network did not answer. Nothing was lost. Try again in a minute.';
  // Our own messages are plain errors. Anything else is technical, so keep it off the screen.
  if ((error as Error)?.constructor === Error) return text.slice(0, 200);
  return 'That did not go through. Check your connection and your wallet, then try again.';
}
