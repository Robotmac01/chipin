/** How long people have to join. The contracts accept ten minutes or more. */
export const LEAST_TIME = 600;
export const UNITS = [[60, 'Minutes'], [3600, 'Hours'], [86400, 'Days']] as const;

/** Seconds for what someone typed, or 0 when it is not a time the contract accepts. */
export function span(text: string, unit: number, most: number) {
  if (!/^\d{1,5}$/.test(text.trim())) return 0;
  const seconds = Number(text.trim()) * unit;
  return seconds >= LEAST_TIME && seconds <= most ? seconds : 0;
}
export const timeRule = (most: number) => `Choose from 10 minutes to ${most / 86400} days.`;
