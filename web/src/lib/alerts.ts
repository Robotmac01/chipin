import { type Bill, MAX_CHECKS, MIN_PEOPLE } from './types.ts';

/** Alerts name the bill and never an amount, because other people can read a lock screen. */
export interface Alert { key: string; bill: number; title: string; text: string; at: number; read: boolean; /** The person it is about. */ who?: string; /** The page it opens, when that is not a bill. */ to?: string; kind?: 'tx' | 'in' }
export interface Change { text: string; who?: string }
interface Seen { status: Bill['status']; people: string[]; checks: number; closing: boolean; late: boolean }
interface Saved { seen: Record<string, Seen>; items: Alert[]; groups?: Record<string, { status: string; people: string[] }> }

const DAY = 86400;
const KEEP = 80;
const finished = (b: Bill) => b.status === 'paid' || b.status === 'cancelled';

export function look(b: Bill, now: number): Seen {
  return { status: b.status, people: b.people.filter((p) => !p.you).map((p) => p.address.toLowerCase()), checks: b.checks, closing: b.deadline - now < DAY / 4, late: now >= b.deadline };
}

/** What changed on one bill since you last looked. Your own joining is not news. */
export function changes(was: Seen, b: Bill, now: number): Change[] {
  const is = look(b, now);
  const out: Change[] = [], add = (text: string) => out.push({ text });
  if (is.status !== was.status) {
    if (is.status === 'paid') return [{ text: b.joined ? 'Paid in full. See your share.' : 'Paid in full.' }];
    if (is.status === 'cancelled') return [{ text: b.joined ? 'Cancelled. Take your money back.' : 'Cancelled. Nothing was paid.' }];
    if (was.status === 'open') add('The split has started.');
  }
  if (finished(b)) return out;
  const joined = is.people.filter((p) => !was.people.includes(p));
  const left = was.people.filter((p) => !is.people.includes(p));
  for (const who of joined) out.push({ text: 'joined', who });
  for (const who of left) out.push({ text: 'left', who });
  if (is.status !== 'open') return out;
  // A try that has just ended without covering the bill puts it back to open.
  if (was.status === 'checking' || is.checks > was.checks) add(is.checks >= MAX_CHECKS ? 'Not covered after three tries. Take your money back.' : 'Not covered yet. Anyone can add more.');
  const ready = b.people.length >= MIN_PEOPLE;
  if (ready && joined.length && b.people.length - joined.length < MIN_PEOPLE && b.youOrganise) add('Ready to split.');
  if (is.late && !was.late) add(ready ? 'Time is up. Anyone can split it now.' : 'Time is up. Too few people joined.');
  else if (is.closing && !was.closing) add(b.joined ? 'Closes soon.' : 'Closes soon. Set your limit.');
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
export function update(account: string, bills: Bill[], now = Math.floor(Date.now() / 1000)) {
  const s = load(account);
  const fresh: Alert[] = [];
  for (const b of bills) {
    const was = s.seen[b.id];
    if (was) for (const c of changes(was, b, now)) fresh.push({ key: `${b.id}-${now}-${c.who ?? ''}${c.text}`, bill: b.id, title: b.title, at: now, read: false, ...c });
    s.seen[b.id] = look(b, now);
  }
  s.items = [...fresh.reverse(), ...s.items].slice(0, KEEP);
  save(account, s);
  return fresh;
}
interface Group { id: number; title: string; status: string; people: string[]; joined: boolean }
const DID = { plan: 'sealed a budget', pot: 'gave a gift' };
const NOW: Record<string, string> = { decided: 'Your place is chosen.', reached: 'Goal reached.', paid: 'Paid out.', cancelled: 'Cancelled.' };
/** The same for plans and pots, where the news is who came in and how it ended. */
export function updateGroups(account: string, kind: keyof typeof DID, groups: Group[], now = Math.floor(Date.now() / 1000)) {
  const s = load(account), fresh: Alert[] = [];
  s.groups ??= {};
  for (const g of groups) {
    const to = `${kind}-${g.id}`, was = s.groups[to], people = g.people.map((p) => p.toLowerCase()).filter((p) => p !== account.toLowerCase());
    const add = (c: Change) => fresh.push({ key: `${to}-${now}-${c.who ?? ''}${c.text}`, bill: 0, title: g.title, at: now, read: false, to, ...c });
    if (was) {
      for (const who of people) if (!was.people.includes(who)) add({ text: DID[kind], who });
      if (g.status !== was.status && NOW[g.status]) add({ text: NOW[g.status] });
    }
    s.groups[to] = { status: g.status, people };
  }
  s.items = [...fresh.reverse(), ...s.items].slice(0, KEEP);
  save(account, s);
  return fresh;
}
export function noteSignIn(account: string, text: string, now = Math.floor(Date.now() / 1000)) {
  const s = load(account), a: Alert = { key: `in-${now}`, bill: 0, title: 'Signed in', text, at: now, read: true, to: 'me', kind: 'in' };
  s.items = [a, ...s.items].slice(0, KEEP);
  save(account, s);
  announce([a]);
}

/** What is on screen right now. Each one leaves by itself. */
export const EVENTS = new Set<() => void>();
export const pops: { now: Alert[] } = { now: [] };
export const announce = (list: Alert[]) => { if (list.length) { pops.now = [...list, ...pops.now].slice(0, 3); EVENTS.forEach((run) => run()); } };
export const dismiss = (key: string) => { pops.now = pops.now.filter((a) => a.key !== key); EVENTS.forEach((run) => run()); };

export const hrefOf = (a: Alert) => (a.to?.startsWith('https://') ? a.to : `#${a.to ?? `bill-${a.bill}`}`);
export const say = (a: Pick<Alert, 'who' | 'text'>, nameOf: (address: string) => string) => (a.who ? `${nameOf(a.who) || `${a.who.slice(0, 6)}...${a.who.slice(-4)}`} ${a.text}` : a.text);
export function markRead(account: string) {
  const s = load(account);
  s.items = s.items.map((i) => ({ ...i, read: true }));
  save(account, s);
}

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
  await show('Chip In', 'Alerts are on.', 'activity');
  return device();
}
export function turnOff(): Device {
  try { localStorage.setItem(OFF, '1'); } catch { /* Storage blocked. */ }
  return 'off';
}
export async function show(title: string, body: string, to: string) {
  if (device() !== 'on') return;
  await navigator.serviceWorker.register('/sw.js');
  const worker = await navigator.serviceWorker.ready;
  await worker.showNotification(title, { body, icon: '/icon-192.png', badge: '/badge.png', tag: `${to}-${body}`, data: to });
}
export function ago(at: number, now = Date.now() / 1000) {
  const s = Math.max(0, now - at);
  return s < 60 ? 'Now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < DAY ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / DAY)}d`;
}
