/** Everything this browser remembers for Chip In. The key of a Chip In account is left out on purpose. It has its own link. */
const OURS = /^chipin-(names|payees|regular|funded|invites|theme|alerts-0x[0-9a-f]{40}|receipts-0x[0-9a-f]{40})$/;

export function pack(store: Storage) {
  const data: Record<string, string> = {};
  for (let i = 0; i < store.length; i++) { const k = store.key(i)!; if (OURS.test(k)) data[k] = store.getItem(k)!; }
  return JSON.stringify({ app: 'chip-in', version: 1, data }, null, 1);
}
/** Adds a backup to what is here. Returns how many parts were restored. */
export function unpack(text: string, store: Storage) {
  const file = JSON.parse(text) as { app?: string; data?: Record<string, unknown> };
  if (file?.app !== 'chip-in' || !file.data || typeof file.data !== 'object') throw new Error('This is not a Chip In backup.');
  let n = 0;
  for (const [k, v] of Object.entries(file.data)) {
    if (!OURS.test(k) || typeof v !== 'string' || v.length > 200_000) continue;
    if (k !== 'chipin-theme') {
      const now = JSON.parse(store.getItem(k) ?? 'null'), then = JSON.parse(v);
      // Maps, such as names and invites, are merged. What is already here wins.
      const both = now && then && typeof now === 'object' && typeof then === 'object' && !Array.isArray(now) && !Array.isArray(then);
      store.setItem(k, both ? JSON.stringify({ ...then, ...now }) : (store.getItem(k) ?? v));
    } else store.setItem(k, v);
    n++;
  }
  if (!n) throw new Error('This backup is empty.');
  return n;
}
export function wipe(store: Storage) {
  for (const k of Array.from({ length: store.length }, (_, i) => store.key(i)!)) if (k.startsWith('chipin-')) store.removeItem(k);
}
