import { format } from './money.ts';
import { photoFor } from './look.ts';
import type { Bill, Mine } from './types.ts';

export type Row = Mine & { bill: Bill };
export const KINDS = [['dinner', 'Food'], ['rent', 'Home'], ['trip', 'Trips'], ['celebration', 'Celebrations']] as const;

const settled = (rows: Row[]) => rows.filter((r) => r.bill.status === 'paid' && r.covered === true && r.share !== null && r.total !== null);
const even = (r: Row) => Math.round(r.total! / Math.max(1, r.bill.people.length));

/** The last few months, oldest first. A month with nothing paid stays in the list. */
export function months(rows: Row[], now = new Date(), count = 6) {
  const list = Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, name: d.toLocaleString('en', { month: 'short' }), paid: 0, even: 0 };
  });
  for (const r of settled(rows)) {
    const d = new Date(Math.min(r.bill.deadline * 1000, now.getTime())), m = list.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (m) { m.paid += r.share!; m.even += even(r); }
  }
  return list;
}
export function kinds(rows: Row[]) {
  return KINDS.map(([id, name]) => ({ id, name, paid: settled(rows).filter((r) => photoFor(r.bill.title) === id).reduce((n, r) => n + r.share!, 0) }));
}
export const locked = (rows: Row[]) => rows.filter((r) => r.bill.joined && r.bill.status !== 'paid').reduce((n, r) => n + r.limit, 0);

/** Everyone you have shared a bill with, most often first. */
export function friends(bills: Bill[]) {
  const all = new Map<string, { address: string; bills: number; last: Bill }>();
  for (const b of bills) for (const p of b.people) {
    if (p.you) continue;
    const k = p.address.toLowerCase(), was = all.get(k);
    all.set(k, { address: p.address, bills: (was?.bills ?? 0) + 1, last: was && was.last.id > b.id ? was.last : b });
  }
  return [...all.values()].sort((a, b) => b.bills - a.bills || b.last.id - a.last.id);
}

/** Opening a cell that starts with one of these can run a formula in a spreadsheet, so it is made plain text. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;
export function csv(rows: Row[]) {
  const lines = settled(rows).map((r) => [String(r.bill.id), r.bill.title, new Date(r.bill.deadline * 1000).toISOString().slice(0, 10), format(r.total!), String(r.bill.people.length), format(r.share!), format(even(r))]);
  return [['Bill', 'Name', 'Closed', 'Total', 'People', 'You paid', 'Even share'], ...lines].map((l) => l.map(cell).join(',')).join('\r\n');
}
/** The next seven days and the bills that close on each. */
export function week(bills: Bill[], now = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), start = d.getTime() / 1000, end = start + 86400;
    return { date: d, bills: bills.filter((b) => b.status === 'open' && b.deadline >= start && b.deadline < end && b.deadline * 1000 > now.getTime()) };
  });
}
