/** Seals a name and photo on your device. Layout before sealing: name length, name, picture. */
export const MAX_PHOTO = 7000;
export const cleanName = (name: string) => name.replace(/[\p{C}]/gu, '').trim().slice(0, 24);

const keyBytes = (key: bigint) => Uint8Array.from({ length: 16 }, (_, i) => Number((key >> BigInt(8 * (15 - i))) & 255n));
const load = (key: bigint, use: 'encrypt' | 'decrypt') => crypto.subtle.importKey('raw', keyBytes(key), 'AES-GCM', false, [use]);
export const newKey = () => crypto.getRandomValues(new Uint8Array(16)).reduce((n, b) => (n << 8n) | BigInt(b), 0n);

export async function seal(key: bigint, name: string, photo: Uint8Array) {
  const label = new TextEncoder().encode(cleanName(name)), iv = crypto.getRandomValues(new Uint8Array(12));
  if (photo.length > MAX_PHOTO) throw new Error('That photo is too large.');
  const plain = new Uint8Array([label.length, ...label, ...photo]);
  return new Uint8Array([...iv, ...new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await load(key, 'encrypt'), plain))]);
}
export async function unseal(key: bigint, sealed: Uint8Array) {
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, await load(key, 'decrypt'), sealed.slice(12)));
  const end = 1 + plain[0];
  return { name: cleanName(new TextDecoder().decode(plain.slice(1, end))), photo: picture(plain.slice(end)) };
}
/** Other people choose these bytes, so only a real picture format is ever shown. */
export function picture(b: Uint8Array) {
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45, jpeg = b[0] === 0xff && b[1] === 0xd8;
  if (!webp && !jpeg) return '';
  let text = '';
  for (const n of b) text += String.fromCharCode(n);
  return `data:image/${webp ? 'webp' : 'jpeg'};base64,${btoa(text)}`;
}
