/** The error and everything under it, for a bug report. Long values are cut, so no encrypted data or address is copied. */
export function details(error: unknown): string {
  const parts: string[] = [];
  for (let e = error as { name?: string; code?: unknown; shortMessage?: string; message?: string; cause?: unknown } | undefined, i = 0; e && i < 6; e = e.cause as typeof e, i++) {
    const text = String(e.shortMessage ?? e.message ?? e).split('\n')[0].replace(/0x[0-9a-fA-F]{12,}/g, (h) => `${h.slice(0, 8)}...`).slice(0, 220);
    parts.push(`${e.name ?? 'Error'}${e.code ? ` ${String(e.code)}` : ''}: ${text}`);
  }
  return parts.join('\n');
}
export const about = () => `${navigator.userAgent}\n${new Date().toISOString()}`;

/** The last problem on this tab, so it can be read on the check page. */
export const keepProblem = (text: string) => { try { sessionStorage.setItem('chipin-problem', text); } catch { /* Storage is off. */ } };
export const lastProblem = () => { try { return sessionStorage.getItem('chipin-problem') ?? ''; } catch { return ''; } };
