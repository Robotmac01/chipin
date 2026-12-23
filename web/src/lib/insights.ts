export interface Settled { share: number; total: number; people: number }

/** All of this is worked out on your device from numbers only you can open. */
export function summary(bills: Settled[]) {
  const paid = bills.reduce((sum, b) => sum + b.share, 0);
  // Above zero: you covered some of what others could not. Below zero: they did that for you.
  const extra = bills.reduce((sum, b) => sum + b.share - Math.round(b.total / b.people), 0);
  return { paid, extra, count: bills.length };
}

/** A comfortable limit, rounded down to whole dollars. */
export function comfortable(leftCents: number, percent: number) {
  return Math.max(0, Math.floor((leftCents * percent) / 100 / 100)) * 100;
}

export interface Item { name: string; price: string }
export function addUp(prices: (number | null)[], tip: number) {
  const sum = prices.reduce<number>((all, p) => all + (p ?? 0), 0);
  return sum + Math.round((sum * tip) / 100);
}
