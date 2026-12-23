import { useSyncExternalStore } from 'react';

/** Names and photos you have opened, kept in this browser so they show at once next time. */
export interface Opened { key: string; name: string; photo: string }
const PLACE = 'chipin-faces';
let all: Record<string, Opened> | undefined;
const listeners = new Set<() => void>();
const read = () => { if (!all) try { all = JSON.parse(localStorage.getItem(PLACE) ?? '{}') as Record<string, Opened>; } catch { all = {}; } return all!; };

export const faceOf = (address: string): Opened | undefined => read()[address.toLowerCase()];
export function keepFace(address: string, face: Opened | null) {
  all = { ...read() };
  if (face) all[address.toLowerCase()] = face; else delete all[address.toLowerCase()];
  try { localStorage.setItem(PLACE, JSON.stringify(all)); } catch { /* Storage blocked or full. It still shows until you leave. */ }
  listeners.forEach((l) => l());
}
export const useFace = (address: string) => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => faceOf(address));

const TONES = [['#8c1f40', '#f0b8c4'], ['#24594b', '#a9d9c4'], ['#8a5312', '#f3cf94'], ['#3b4a86', '#bcc7f2'], ['#6b3a75', '#e2bdea'], ['#2c6272', '#a8dbe6']];
/** The pattern that stands in for a photo. It comes from the address, so it is the same for everyone. */
export function tones(address: string) {
  const n = Number.parseInt(address.slice(-8), 16) || 0, [deep, pale] = TONES[n % TONES.length];
  return { deep, pale, turn: ((n >>> 4) % 63) / 10, wide: 1.3 + ((n >>> 10) % 16) / 10 };
}
