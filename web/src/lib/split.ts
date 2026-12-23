/** The rule in ChipIn.sol, in plain numbers. Used by the example on the home page. */
export function fairSplit(total: number, limits: number[]): number[] | null {
  if (limits.reduce((a, b) => a + b, 0) < total) return null;
  const full = limits.map((l) => limits.reduce((s, x) => s + Math.min(x, l), 0) <= total);
  const sharers = full.filter((f) => !f).length;
  const rest = total - limits.reduce((s, l, i) => s + (full[i] ? l : 0), 0);
  let spare = sharers ? rest % sharers : 0;
  return limits.map((l, i) => (full[i] ? l : Math.floor(rest / sharers) + (spare-- > 0 ? 1 : 0)));
}
