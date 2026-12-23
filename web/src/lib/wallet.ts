import { useSyncExternalStore } from 'react';
import type { EIP1193Provider } from 'viem';
import { passWallet, readPass } from './pass.ts';

declare global { interface Window { ethereum?: EIP1193Provider } }

export const RPC = 'https://bsc-testnet.bnbchain.org';
/** Wallets that do not know this network test the address before they add it, so it has to answer. */
export const NETWORK = { name: 'BNB Smart Chain Testnet', rpc: RPC, id: 97, symbol: 'tBNB', explorer: 'https://testnet.bscscan.com' };
const HEX = '0x61';

export interface Wallet { id: string; name: string; icon: string; provider: EIP1193Provider }
type Ask = (args: { method: string; params?: unknown }) => Promise<unknown>;
const asker = (p: EIP1193Provider) => p.request.bind(p) as unknown as Ask;

// Every modern wallet announces itself (EIP-6963). Older ones only set window.ethereum, sometimes late.
const none: Wallet[] = [];
let found = none;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
function legacy() {
  if (found.length || !window.ethereum) return;
  found = [{ id: 'browser', name: 'Wallet', icon: '', provider: window.ethereum }];
  tell();
}
if (typeof window !== 'undefined') {
  addEventListener('eip6963:announceProvider', (e) => {
    const { info, provider } = (e as CustomEvent<{ info?: { rdns?: string; name?: string; icon?: string }; provider?: EIP1193Provider }>).detail ?? {};
    if (!provider || !info?.rdns || found.some((w) => w.id === info.rdns)) return;
    const icon = info.icon?.startsWith('data:image/') ? info.icon : '';
    found = [...found.filter((w) => w.id !== 'browser'), { id: info.rdns, name: String(info.name ?? 'Wallet').slice(0, 30), icon, provider }];
    tell();
  });
  dispatchEvent(new Event('eip6963:requestProvider'));
  addEventListener('ethereum#initialized', legacy, { once: true });
  for (const wait of [0, 300, 1000, 3000]) setTimeout(legacy, wait);
}
export const useWallets = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => found, () => none);

const CHOICE = 'chipin-wallet';
export function remember(id: string) { try { localStorage.setItem(CHOICE, id); } catch { /* Storage blocked. */ } }
export function chosen(id?: string): Wallet | undefined {
  legacy();
  let last: string | null = null;
  try { last = localStorage.getItem(CHOICE); } catch { /* Storage blocked. */ }
  if (readPass() && (id === 'pass' || (!id && (last === 'pass' || !found.length)))) return passWallet;
  return found.find((w) => w.id === id) ?? found.find((w) => w.id === last) ?? found[0];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export function refused(e: unknown): boolean {
  const { code, message } = (e ?? {}) as { code?: number; message?: string };
  return code === 4001 || /reject|denied|cancell?ed/i.test(String(message));
}
const waiting = (e: unknown) => (e as { code?: number })?.code === -32002;

/** Some wallets answer with a number or a decimal string. */
export async function onNetwork(provider: EIP1193Provider) {
  try { return Number(await asker(provider)({ method: 'eth_chainId' })) === NETWORK.id; } catch { return false; }
}
async function settled(provider: EIP1193Provider) {
  for (let i = 0; i < 8; i++) { if (await onNetwork(provider)) return true; await sleep(300); }
  return false;
}

/** Switches to the test network, and adds it first in wallets that have never seen it. */
export async function toNetwork(provider: EIP1193Provider, onStep?: (text: string) => void) {
  if (await onNetwork(provider)) return;
  const ask = asker(provider);
  onStep?.('Approve the BNB test network in your wallet');
  const change = () => ask({ method: 'wallet_switchEthereumChain', params: [{ chainId: HEX }] });
  const stop = (e: unknown) => { if (refused(e) || waiting(e)) throw e; };
  // Wallets report an unknown network in different ways, so any failure except a refusal leads to adding it.
  try { await change(); if (await settled(provider)) return; } catch (e) { stop(e); }
  try {
    await ask({ method: 'wallet_addEthereumChain', params: [{
      chainId: HEX, chainName: NETWORK.name, nativeCurrency: { name: 'BNB', symbol: NETWORK.symbol, decimals: 18 }, rpcUrls: [NETWORK.rpc], blockExplorerUrls: [NETWORK.explorer],
    }] });
  } catch (e) { stop(e); }
  if (await settled(provider)) return;
  // Adding does not always switch.
  try { await change(); } catch (e) { stop(e); }
  if (!(await settled(provider))) throw new Error('Your wallet did not change network. Add the network in your wallet settings, then try again.');
}
