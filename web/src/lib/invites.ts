/**
 * An invite is a one-time private key that travels after the # in a link, which browsers never
 * send to a server. It can only admit people to one bill or pot. It holds no money and cannot move any.
 */
const KEY = 'chipin-invites';

function read(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; }
}

export function saveInvite(scope: string, id: number, secret: string) {
  if (!/^0x[0-9a-f]{64}$/.test(secret)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [`${scope}-${id}`]: secret })); } catch { /* Private browsing. The link still works once. */ }
}

export function getInvite(scope: string, id: number): `0x${string}` | null {
  const secret = read()[`${scope}-${id}`];
  return secret && /^0x[0-9a-f]{64}$/.test(secret) ? (secret as `0x${string}`) : null;
}

export const linkFor = (id: number, secret: string, kind: 'join' | 'gift' | 'pick' = 'join') => `${location.origin}${location.pathname}#${kind}-${id}-${secret.slice(2)}`;

/** Takes the secret out of the address bar and history as soon as it is read. */
export function acceptFromHash(scope: string, parts: string[], page = 'bill'): number | null {
  const id = Number(parts[1]);
  if (!Number.isSafeInteger(id) || id < 1) return null;
  saveInvite(scope, id, `0x${(parts[2] ?? '').toLowerCase()}`);
  history.replaceState(null, '', `${location.pathname}#${page}-${id}`);
  return id;
}
