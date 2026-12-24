import { useEffect, useSyncExternalStore } from 'react';
import { isWaiting, watchWaiting } from './soon.ts';

/** Runs once someone stops typing an amount. */
export function useSettled(value: number | null, run: (value: number) => void, on = true) {
  useEffect(() => { if (!value || !on) return; const t = setTimeout(() => run(value), 700); return () => clearTimeout(t); }, [value, on]);
}
/** True while something private is still opening in the background. */
export const useWaiting = (key: string) => useSyncExternalStore(watchWaiting, () => isWaiting(key), () => false);
