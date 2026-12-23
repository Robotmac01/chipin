import { faceOf } from './cache.ts';

/** Things that make the next bill quicker. Kept in this browser only. */
function read<T>(key: string, empty: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? empty; } catch { return empty; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage blocked. */ }
}
const NAMES = 'chipin-names', PAYEES = 'chipin-payees';

export const shorten = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;
/** The name you gave someone. Without one, the name they put on their own photo. */
export const nameOf = (address: string) => read<Record<string, string>>(NAMES, {})[address.toLowerCase()] || faceOf(address)?.name || '';
export function setName(address: string, name: string) {
  const all = read<Record<string, string>>(NAMES, {});
  const clean = name.trim().slice(0, 24);
  if (clean) all[address.toLowerCase()] = clean; else delete all[address.toLowerCase()];
  write(NAMES, all);
}
export const payees = () => read<string[]>(PAYEES, []).filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a)).slice(0, 4);
export const rememberPayee = (address: string) => write(PAYEES, [address, ...payees().filter((a) => a.toLowerCase() !== address.toLowerCase())].slice(0, 4));

export interface Draft { title: string; amount: string; payee: string }
let draft: Draft | null = null;
export const setDraft = (d: Draft) => { draft = d; };
export const takeDraft = () => draft;
export const clearDraft = () => { draft = null; };

/** Bills that come round again, like rent. */
export type Regular = Draft;
const REGULAR = 'chipin-regular', FUNDED = 'chipin-funded';
export const regulars = () => read<Regular[]>(REGULAR, []).filter((r) => r && typeof r.title === 'string' && typeof r.payee === 'string').slice(0, 6);
export const saveRegular = (r: Regular) => write(REGULAR, [r, ...regulars().filter((x) => x.title !== r.title)].slice(0, 6));
export const forgetRegular = (title: string) => write(REGULAR, regulars().filter((x) => x.title !== title));
export const funded = (account: string) => read<string[]>(FUNDED, []).includes(account.toLowerCase());
export const markFunded = (account: string) => write(FUNDED, [...new Set([...read<string[]>(FUNDED, []), account.toLowerCase()])]);

export function deadlineLink(title: string, id: number, deadline: number) {
  const at = (s: number) => new Date(s * 1000).toISOString().replace(/[-:]|\.\d+/g, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${title} closes`, dates: `${at(deadline - 3600)}/${at(deadline)}`, details: `${location.origin}/#bill-${id}` });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function reminderLink(title: string) {
  const day = new Date(Date.now() + 28 * 86400_000).toISOString().slice(0, 10).replaceAll('-', '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `Split ${title}`, dates: `${day}/${day}`, recur: 'RRULE:FREQ=MONTHLY', details: `${location.origin}/#new` });
  return `https://calendar.google.com/calendar/render?${q}`;
}
