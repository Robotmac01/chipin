import { type ButtonHTMLAttributes, type ReactNode, useState } from 'react';
import { encode } from 'uqr';

export function Button({ children, kind = 'main', busy = false, ...rest }: {
  children: ReactNode; kind?: 'main' | 'quiet' | 'text' | 'light' | 'glass'; busy?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={`btn btn-${kind} ${rest.className ?? ''}`} disabled={rest.disabled || busy} aria-busy={busy}>{children}</button>;
}

/** Copies the exact cause of a problem, ready to send to us. */
export function CopyReport({ report }: { report: string }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className="copy-report" onClick={async () => { try { await navigator.clipboard.writeText(report); setCopied(true); } catch { prompt('Copy this', report); } }}>{copied ? 'Copied' : 'Copy report'}</button>;
}

export function Tick() {
  return <svg className="tick" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** A number that stays covered. It is never in the page, so there is nothing to uncover. */
export function Hidden() {
  return <span className="hidden"><span aria-hidden="true">••••</span><span className="sr">Private</span></span>;
}

/** Your own number, covered until you ask, in case someone is looking over your shoulder. */
export function Secret({ children, label }: { children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" className={open ? 'secret is-open' : 'secret'} onClick={() => setOpen(!open)} aria-label={open ? `Hide ${label}` : `Show ${label}`}>
      <span className="secret-value">{open ? children : '••••'}</span><span className="secret-hint">{open ? 'Hide' : 'Show'}</span>
    </button>
  );
}

export function QrCode({ text }: { text: string }) {
  const { data, size } = encode(text, { border: 2 });
  const path = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code for the invite link" shapeRendering="crispEdges"><path d={path} fill="currentColor" /></svg>;
}

/** A photo that fills the space behind its content. */
export function Backdrop({ photo, tall, className = '', first = false, children }: { photo: string; tall: string; className?: string; first?: boolean; children: ReactNode }) {
  return (
    <section className={`backdrop ${className}`}>
      <picture><source media="(max-width: 700px)" srcSet={`/photos/${tall}.webp`} /><img src={`/photos/${photo}.webp`} alt="" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : 'auto'} decoding="async" /></picture>
      <div className="wrap">{children}</div>
    </section>
  );
}

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--wine)" />
      <g fill="#fff"><path d="M15 6v10L7.5 22.500A10 10 0 0 1 15 6Z" /><path d="M17 6a10 10 0 0 1 9 9H17Z" /><path d="M26 17a10 10 0 0 1-17 7L17 17Z" /></g>
    </svg>
  );
}
