import { type Bill, MAX_CHECKS, MIN_PEOPLE } from './types.ts';

/** Alerts name the bill and never an amount, because other people can read a lock screen. */
export interface Alert { key: string; bill: number; title: string; text: string; at: number; read: boolean }
interface Seen { status: Bill['status']; people: string[]; checks: number; closing: boolean; late: boolean }
interface Saved { seen: Record<string, Seen>; items: Alert[] }

const DAY = 86400;
const KEEP = 20;
const finished = (b: Bill) => b.status === 'paid' || b.status === 'cancelled';

export function look(b: Bill, now: number): Seen {
  return { status: b.status, people: b.people.filter((p) => !p.you).map((p) => p.address.toLowerCase()), checks: b.checks, closing: b.deadline - now < DAY / 4, late: now >= b.deadline };
}

/** What changed on one bill since you last looked. Your own joining is not news. */
export function changes(was: Seen, b: Bill, now: number, nameOf: (address: string) => string): string[] {
  const is = look(b, now);
  const out: string[] = [];
  if (is.status !== was.status) {
    if (is.status === 'paid') return [b.joined ? 'Paid in full. See your share.' : 'Paid in full.'];
    if (is.status === 'cancelled') return [b.joined ? 'Cancelled. Take your money back.' : 'Cancelled. Nothing was paid.'];
    if (was.status === 'open') out.push('The split has started.');
  }
  if (finished(b)) return out;
  const joined = is.people.filter((p) => !was.people.includes(p));
  const left = was.people.filter((p) => !is.people.includes(p));
  if (joined.length === 1) out.push(`${nameOf(joined[0]) || 'Someone'} joined.`);
  else if (joined.length) out.push(`${joined.length} people joined.`);
  if (left.length === 1) out.push(`${nameOf(left[0]) || 'Someone'} left.`);
  else if (left.length) out.push(`${left.length} people left.`);
  if (is.status !== 'open') return out;
  // A try that has just ended without covering the bill puts it back to open.
  if (was.status === 'checking' || is.checks > was.checks) out.push(is.checks >= MAX_CHECKS ? 'Not covered after three tries. Take your money back.' : 'Not covered yet. Anyone can add more.');
  const ready = b.people.length >= MIN_PEOPLE;
  if (ready && joined.length && b.people.length - joined.length < MIN_PEOPLE && b.youOrganise) out.push('Ready to split.');
  if (is.late && !was.late) out.push(ready ? 'Time is up. Anyone can split it now.' : 'Time is up. Too few people joined.');
  else if (is.closing && !was.closing) out.push(b.joined ? 'Closes soon.' : 'Closes soon. Set your limit.');
  return out;
}

const place = (account: string) => `chipin-alerts-${account.toLowerCase()}`;
export function load(account: string): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(place(account)) ?? 'null') as Saved | null;
    if (s && typeof s.seen === 'object' && Array.isArray(s.items)) return s;
  } catch { /* Storage blocked or damaged. Start clean. */ }
  return { seen: {}, items: [] };
}
const save = (account: string, s: Saved) => { try { localStorage.setItem(place(account), JSON.stringify(s)); } catch { /* Storage blocked. */ } };

/** Compares every bill with the last visit, so nothing is missed while you were away. */
export function update(account: string, bills: Bill[], nameOf: (address: string) => string, now = Math.floor(Date.now() / 1000)) {
  const s = load(account);
  const fresh: Alert[] = [];
  for (const b of bills) {
    const was = s.seen[b.id];
    if (was) for (const text of changes(was, b, now, nameOf)) fresh.push({ key: `${b.id}-${now}-${text}`, bill: b.id, title: b.title, text, at: now, read: false });
    s.seen[b.id] = look(b, now);
  }
  s.items = [...fresh.reverse(), ...s.items].slice(0, KEEP);
  save(account, s);
  return { items: s.items, fresh };
}
export function markRead(account: string) {
  const s = load(account);
  s.items = s.items.map((i) => ({ ...i, read: true }));
  save(account, s);
}
export function clear(account: string) { save(account, { ...load(account), items: [] }); }

const OFF = 'chipin-alerts-off';
export type Device = 'none' | 'ask' | 'blocked' | 'on' | 'off';
export function device(): Device {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'none';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'ask';
  try { return localStorage.getItem(OFF) ? 'off' : 'on'; } catch { return 'on'; }
}
export async function turnOn(): Promise<Device> {
  if ((await Notification.requestPermission()) !== 'granted') return device();
  try { localStorage.removeItem(OFF); } catch { /* Storage blocked. */ }
  await navigator.serviceWorker.register('/sw.js');
  await show('Chip In', 'Alerts are on.', 0);
  return device();
}
export function turnOff(): Device {
  try { localStorage.setItem(OFF, '1'); } catch { /* Storage blocked. */ }
  return 'off';
}
export async function show(title: string, body: string, bill: number) {
  if (device() !== 'on') return;
  await navigator.serviceWorker.register('/sw.js');
  const worker = await navigator.serviceWorker.ready;
  await worker.showNotification(title, { body, icon: '/icon-192.png', badge: '/badge.png', tag: `bill-${bill}-${body}`, data: bill });
}
export function ago(at: number, now = Date.now() / 1000) {
  const s = Math.max(0, now - at);
  return s < 60 ? 'Now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < DAY ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / DAY)}d`;
}
