import { useEffect, useState } from 'react';
import { about, details, lastProblem } from '../lib/report.ts';
import { Button, Tick } from '../ui/Bits.tsx';
import './check.css';

interface Row { name: string; state: 'wait' | 'now' | 'ok' | 'bad'; seconds?: number }

export function Check() {
  const [rows, setRows] = useState<Row[]>([]);
  const [report, setReport] = useState('');
  const [before] = useState(lastProblem);
  const [turn, setTurn] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    let stop = () => {};
    setReport('');
    void (async () => {
      const { steps } = await import('../lib/check.ts');
      if (!live) return;
      const { sdk, list } = steps();
      stop = () => sdk.terminate();
      const state: Row[] = list.map(([name]) => ({ name, state: 'wait' }));
      const draw = (i: number, change: Partial<Row>) => { Object.assign(state[i], change); if (live) setRows(state.map((r) => ({ ...r }))); };
      for (const [i, [name, task]] of list.entries()) {
        const began = performance.now();
        draw(i, { state: 'now' });
        try { await task(); draw(i, { state: 'ok', seconds: (performance.now() - began) / 1000 }); } catch (e) { draw(i, { state: 'bad' }); if (live) setReport(`${name}\n${details(e)}\n${about()}`); break; }
        if (!live) return;
      }
      stop();
    })().catch(() => { if (live) setReport('The check could not start.'); });
    return () => { live = false; stop(); };
  }, [turn]);
  const done = rows.length > 0 && rows.every((r) => r.state === 'ok');
  return (
    <div className="narrow check">
      <h1>{done ? 'Everything works' : report ? 'Something is not working' : 'Checking Chip In'}</h1>
      <p className="lead">This tries each part for real on your device. It sends nothing and costs nothing.</p>
      <ul>{rows.map((r) => <li key={r.name} className={`is-${r.state}`}><span>{r.name}</span>{r.state === 'ok' ? <em>{r.seconds!.toFixed(1)}s<Tick /></em> : r.state === 'bad' ? <em>Failed</em> : r.state === 'now' ? <em>Checking<i /></em> : <em>Waiting</em>}</li>)}</ul>
      {(done || report) && <div className="actions"><Button onClick={() => setTurn(turn + 1)}>Check again</Button>{report && <Button kind="quiet" onClick={async () => { try { await navigator.clipboard.writeText(report); setCopied(true); } catch { prompt('Copy this', report); } }}>{copied ? 'Copied' : 'Copy report'}</Button>}</div>}
      {report && <details className="extra"><summary>What went wrong</summary><p className="report">{report}</p></details>}
      {before && <details className="extra"><summary>Last problem you had</summary><p className="report">{before}</p></details>}
    </div>
  );
}
