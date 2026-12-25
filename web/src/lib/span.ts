/** How long people have to join. The contracts accept ten minutes or more. */
export const LEAST_TIME = 600;
const DAY = 86400, HOUR = 3600;
export const parts = (s: number) => [Math.floor(s / DAY), Math.floor((s % DAY) / HOUR), Math.floor((s % HOUR) / 60)] as const;
export const whole = ([d, h, m]: readonly number[]) => d * DAY + h * HOUR + m * 60;
/** The nearest time the contract accepts. */
export const fit = (s: number, most: number) => Math.min(most, Math.max(LEAST_TIME, s));
export const words = (s: number) => parts(s).map((n, i) => (n ? `${n} ${['day', 'hour', 'minute'][i]}${n > 1 ? 's' : ''}` : '')).filter(Boolean).join(' ');
/** When that is, the way people say it. */
export function closes(seconds: number, now = Date.now()) {
  const end = new Date(now + seconds * 1000), start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(end) - start(new Date(now))) / 864e5), clock = end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : end.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock}`;
}
