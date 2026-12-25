import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useNow } from '../lib/bills.ts';
import { closes, fit, parts, whole, words } from '../lib/span.ts';
import './time.css';

const ROW = 44, NAMES = ['Days', 'Hours', 'Minutes'];

/** One column that spins and settles on a number. Drag, scroll, click a number, or use the arrow keys. */
function Wheel({ name, count, value, turn, onPick }: { turn: number; name: string; count: number; value: number; onPick: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null), rest = useRef(0), first = useRef(true), [near, setNear] = useState(value);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const calm = first.current || matchMedia('(prefers-reduced-motion: reduce)').matches;
    first.current = false;
    if (Math.round(el.scrollTop / ROW) !== value || el.scrollTop % ROW) el.scrollTo({ top: value * ROW, behavior: calm ? 'instant' : 'smooth' });
  }, [value, turn]);
  useEffect(() => () => clearTimeout(rest.current), []);
  const at = () => Math.min(count - 1, Math.max(0, Math.round((box.current?.scrollTop ?? 0) / ROW)));
  const key = (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5, Home: -count, End: count }[e.key];
    if (!step) return;
    e.preventDefault();
    onPick(Math.min(count - 1, Math.max(0, value + step)));
  };
  return (
    <div className="wheel"><span aria-hidden="true">{name}</span>
      <div ref={box} role="spinbutton" tabIndex={0} aria-label={name} aria-valuenow={value} aria-valuemin={0} aria-valuemax={count - 1} onKeyDown={key}
        onScroll={() => { setNear(at()); clearTimeout(rest.current); rest.current = window.setTimeout(() => onPick(at()), 140); }}>
        {Array.from({ length: count }, (_, n) => <i key={n} aria-hidden="true" className={n === near ? 'is-on' : ''} onClick={() => onPick(n)}>{n}</i>)}
      </div>
    </div>
  );
}

/** Quick choices spin the wheels. The wheels reach any other time. */
export function TimePicker({ legend, choices, most, value, onChange }: { legend: string; choices: readonly (readonly [number, string])[]; most: number; value: number; onChange: (seconds: number) => void }) {
  useNow(30_000);
  const now = parts(value), counts = [most / 86400 + 1, 24, 60], [turn, setTurn] = useState(0);
  const pick = (i: number, n: number) => {
    if (now[i] === n) return;
    const wanted = whole(now.map((v, j) => (j === i ? n : v))), next = fit(wanted, most);
    onChange(next);
    // The time was out of range and did not change, so the wheel has to be sent back.
    if (next === value) setTurn(turn + 1);
  };
  return (
    <fieldset className="time"><legend>{legend}</legend>
      <div className="time-box">
        <p><b aria-live="polite">{words(value)}</b><small>Closes {closes(value).replace(/^To/, 'to')}</small></p>
        <div className="wheels">{NAMES.map((name, i) => <Wheel key={name} name={name} count={counts[i]} value={now[i]} turn={turn} onPick={(n) => pick(i, n)} />)}</div>
        <div className="chips">{choices.map(([v, label]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{label}</button>)}</div>
      </div>
    </fieldset>
  );
}
