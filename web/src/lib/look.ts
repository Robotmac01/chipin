/** Picks a photo that suits the name of a bill. */
export function photoFor(title: string): 'dinner' | 'rent' | 'trip' | 'celebration' {
  const t = title.toLowerCase();
  if (/rent|light|power|electric|water|wifi|internet|netflix|gas|house|flat|subscription|data/.test(t)) return 'rent';
  if (/trip|beach|travel|flight|hotel|weekend|holiday|camp|fuel|transport|tour/.test(t)) return 'trip';
  if (/birthday|party|wedding|celebrat|gift|graduat|shower|christmas|new year|anniversary/.test(t)) return 'celebration';
  return 'dinner';
}

export function timeLeft(s: number) {
  if (s <= 0) return 'Time is up';
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${m}m ${s % 60}s left`;
}
