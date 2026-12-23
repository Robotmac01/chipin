import { useState } from 'react';
import { comfortable } from '../lib/insights.ts';
import { format, parse } from '../lib/money.ts';
import { Button } from './Bits.tsx';

const FEELS = [[5, 'A little'], [10, 'Some'], [20, 'A lot']] as const;

/** Turns "what is left this month" into a limit. Nothing here is saved or sent. */
export function LimitHelp({ onPick }: { onPick: (amount: string) => void }) {
  const [left, setLeft] = useState('');
  const [percent, setPercent] = useState<number>(10);
  const cents = parse(left);
  const limit = cents ? comfortable(cents, percent) : 0;
  return (
    <details className="extra">
      <summary>Help me choose</summary>
      <div className="helper">
        <div className="field"><label htmlFor="left">Money left until payday</label><input id="left" value={left} onChange={(e) => setLeft(e.target.value)} placeholder="$0" inputMode="decimal" autoComplete="off" /></div>
        <div className="chips" role="group" aria-label="How much of it">{FEELS.map(([p, name]) => <button key={p} type="button" aria-pressed={percent === p} onClick={() => setPercent(p)}>{name}, {p}%</button>)}</div>
        {limit > 0 && <Button kind="quiet" onClick={(e) => { onPick(String(limit / 100)); e.currentTarget.closest('details')?.removeAttribute('open'); }}>Use {format(limit)}</Button>}
        <small>This stays on your device and is not saved.</small>
      </div>
    </details>
  );
}
