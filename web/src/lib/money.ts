export function format(cents: number): string {
  const text = Math.floor(cents / 100).toLocaleString('en-US');
  return cents % 100 ? `$${text}.${String(cents % 100).padStart(2, '0')}` : `$${text}`;
}

/** Reads a money amount as whole cents. Returns null for anything unclear. */
export function parse(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, '');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ''] = clean.split('.');
  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
}

export const MAX_TOTAL = 100_000_00;
