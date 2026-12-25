import '../pages/new.css';
import { useState } from 'react';
import { UNITS, span, timeRule } from '../lib/span.ts';

/** Quick choices, or any time someone types. Reports 0 while a typed time cannot be used. */
export function TimePicker({ legend, choices, most, value, onChange, problem }: { legend: string; choices: readonly (readonly [number, string])[]; most: number; value: number; onChange: (seconds: number) => void; problem?: boolean }) {
  const [own, setOwn] = useState(false), [text, setText] = useState('45'), [unit, setUnit] = useState<number>(60);
  const type = (t: string, u: number) => { setText(t); setUnit(u); onChange(span(t, u, most)); };
  const wrong = own && !value;
  return (
    <fieldset><legend>{legend}</legend>
      <div className="chips times">
        {choices.map(([v, label]) => <button key={v} type="button" aria-pressed={!own && value === v} onClick={() => { setOwn(false); onChange(v); }}>{label}</button>)}
        <button type="button" aria-pressed={own} aria-expanded={own} onClick={() => { setOwn(true); type(text, unit); }}>Custom</button>
      </div>
      {own && <div className="field own-time">
        <div><input aria-label="How long" aria-invalid={wrong} aria-describedby="time-rule" value={text} onChange={(e) => type(e.target.value, unit)} inputMode="numeric" maxLength={5} autoComplete="off" />
          <div className="chips" role="group" aria-label="Unit">{UNITS.map(([u, label]) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => type(text, u)}>{label}</button>)}</div></div>
        <small id="time-rule" className={wrong && (problem || text) ? 'problem' : ''} role={wrong ? 'alert' : undefined}>{timeRule(most)}</small>
      </div>}
    </fieldset>
  );
}
