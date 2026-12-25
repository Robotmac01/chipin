import { announce } from './alerts.ts';

/** Links to your own transactions, kept in this browser. They never hold an amount. */
export interface Receipt { hash: string; what: string; bill: number; at: number }
const place = (account: string) => `chipin-receipts-${account.toLowerCase()}`;
const NAMES: Record<string, string> = { createBill: 'Started a bill', chipIn: 'Locked a limit', splitBill: 'Worked out a split', confirm: 'Confirmed the answer', payOut: 'Settled a bill', leave: 'Took money back', cancel: 'Cancelled a bill', rescue: 'Unlocked a bill', send: 'Sent money privately', fund: 'Added test dollars', createPot: 'Started a pot', give: 'Gave to a pot', takeBack: 'Took a gift back', check: 'Checked a goal', save: 'Saved your photo', introduce: 'Introduced a table', remove: 'Removed your photo', createPlan: 'Started a plan', answer: 'Sealed a budget', ask: 'Compared sealed budgets', 'payOut:': 'Paid out a pot', 'cancel:': 'Cancelled it', 'rescue:': 'Unlocked a pot' };
/** Outside the bills contract the step ends with a colon, because some steps share a name. */
const nameOf = (step: string) => NAMES[step] ?? NAMES[step.replace(':', '')] ?? step;

export function receipts(account: string): Receipt[] {
  try { const all = JSON.parse(localStorage.getItem(place(account)) ?? '[]'); return Array.isArray(all) ? all.filter((r) => r && /^0x[0-9a-f]{64}$/i.test(r.hash) && typeof r.what === 'string') : []; } catch { return []; }
}
export function keepReceipt(account: string, hash: string, step: string, bill = 0) {
  announce([{ key: hash, bill, title: nameOf(step), text: 'Confirmed on BNB testnet', at: Math.floor(Date.now() / 1000), read: true, to: `https://testnet.bscscan.com/tx/${hash}`, kind: 'tx' }]);
  try { localStorage.setItem(place(account), JSON.stringify([{ hash, what: nameOf(step), bill, at: Math.floor(Date.now() / 1000) }, ...receipts(account)].slice(0, 60))); } catch { /* Storage blocked. */ }
}
