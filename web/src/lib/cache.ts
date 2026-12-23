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
