import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type Alert, EVENTS, dismiss, hrefOf, pops, say } from '../lib/alerts.ts';
import { nameOf } from '../lib/book.ts';
import { useStore } from '../lib/store.tsx';
import { CopyReport } from './Bits.tsx';
import { Face } from './Face.tsx';
import './island.css';

const SIGN = { tx: 'M6 12.500l4 4L18.500 8', in: 'M13.500 5H18v14h-4.500M5 12h9.500M11 8.500l3.500 3.500-3.500 3.500', bill: 'M7 4.500h10v15l-2.500-1.700-2.500 1.700-2.500-1.700L7 19.500zM10 9h4M10 12.500h4', stop: 'M8 8l8 8M16 8l-8 8', oops: 'M12 6.500v6.500M12 17v.1' };
export const Sign = ({ kind }: { kind: keyof typeof SIGN }) => <i className={`sign is-${kind}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SIGN[kind]} /></svg></i>;
const none: Alert[] = [], watch = (run: () => void) => { EVENTS.add(run); return () => { EVENTS.delete(run); }; };

/** One small pill for everything Chip In has to tell you. It takes the size of its message: waiting on your wallet, done, or who just joined. The idea comes from Dynamic Island by educalvolpz on 21st.dev. */
export function Island({ quiet = false }: { quiet?: boolean }) {
  const { busy, step, error, report, clearError } = useStore(), list = useSyncExternalStore(watch, () => pops.now, () => none), a = list.at(-1);
  const waiting = Boolean(busy && step), box = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ width: number; height: number }>(), from = useRef(0);
  let key = '', inside: ReactNode = null;
  if (error && !quiet) {
    const stopped = error.startsWith('You cancelled'), [head, small] = stopped ? ['Cancelled', 'Nothing was sent'] : error.split('|');
    key = `error-${error}`;
    inside = <div className="island-in" role="alert">{small && !stopped ? <i className="sign is-wait" /> : <Sign kind={stopped ? 'stop' : 'oops'} />}<span><b>{head}</b>{small && <small>{small}</small>}{report && <CopyReport key={report} report={report} />}</span><button type="button" className="island-x" aria-label="Close" onClick={clearError}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true"><path d={SIGN.stop} /></svg></button></div>;
  } else if (waiting && !quiet) {
    key = `wait-${step}`;
    inside = <div className="island-in"><i className="sign is-wait" /><span><b>{step}</b></span></div>;
  } else if (a) {
    key = a.key;
    inside = <a className="island-in" href={hrefOf(a)} {...(a.kind === 'tx' ? { target: '_blank', rel: 'noopener noreferrer' } : {})} onClick={() => dismiss(a.key)}>{a.who ? <Face address={a.who} size={30} /> : <Sign kind={a.kind ?? 'bill'} />}<span><b>{a.who ? say(a, nameOf) : a.title}</b><small>{a.who ? a.title : a.text}</small></span>{list.length > 1 && <em aria-label={`${list.length - 1} more`}>+{list.length - 1}</em>}</a>;
  }
  // One at a time. The next waits until this one has been on screen.
  const showing = !error && !waiting ? a?.key : undefined;
  useEffect(() => { if (!showing) return; const t = setTimeout(() => dismiss(showing), 4500); return () => clearTimeout(t); }, [showing]);
  useLayoutEffect(() => { const el = box.current?.firstElementChild as HTMLElement | null; setSize(el ? { width: el.offsetWidth + 1, height: el.offsetHeight } : undefined); }, [key]);
  // A flick upwards puts it away.
  const away = () => { if (error) clearError(); else if (showing) dismiss(showing); };
  return (
    <div className="island-place" role="status">
      {inside && <div className="island" ref={box} style={size} onPointerDown={(e) => { from.current = e.clientY; }} onPointerMove={(e) => { if (e.buttons && from.current - e.clientY > 18) away(); }}><div key={key} className="island-fit">{inside}</div></div>}
    </div>
  );
}
