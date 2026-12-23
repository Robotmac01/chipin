import { useState } from 'react';
import { type Item, addUp } from '../lib/insights.ts';
import { format, parse } from '../lib/money.ts';

const TIPS = [0, 5, 10, 15];

/** Adds up a receipt and fills in the total. */
export function Items({ onTotal }: { onTotal: (amount: string) => void }) {
  const [items, setItems] = useState<Item[]>([{ name: '', price: '' }]);
  const [tip, setTip] = useState(0);
  function change(next: Item[], nextTip = tip) {
    setItems(next);
    setTip(nextTip);
    const cents = addUp(next.map((i) => parse(i.price)), nextTip);
    if (cents) onTotal(String(cents / 100));
  }
  const edit = (at: number, part: Partial<Item>) => change(items.map((item, i) => (i === at ? { ...item, ...part } : item)));
  const total = addUp(items.map((i) => parse(i.price)), tip);
  return (
    <details className="extra">
      <summary>Add up a receipt</summary>
      <div className="helper">
        <ul className="items">{items.map((item, i) => (
          <li key={i}>
            <input aria-label={`Item ${i + 1}`} value={item.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder="Item" maxLength={40} />
            <input aria-label={`Price of item ${i + 1}`} value={item.price} onChange={(e) => edit(i, { price: e.target.value })} placeholder="$0" inputMode="decimal" autoComplete="off" />
            <button type="button" aria-label={`Remove item ${i + 1}`} disabled={items.length === 1} onClick={() => change(items.filter((_, k) => k !== i))}>Remove</button>
          </li>
        ))}</ul>
        <button type="button" className="add" onClick={() => setItems([...items, { name: '', price: '' }])}>Add item</button>
        <div><b>Tip</b><div className="chips times" role="group" aria-label="Tip">{TIPS.map((t) => <button key={t} type="button" aria-pressed={tip === t} onClick={() => change(items, t)}>{t ? `${t}%` : 'None'}</button>)}</div></div>
        {total > 0 && <p className="sum" aria-live="polite"><span>Total</span><strong>{format(total)}</strong></p>}
      </div>
    </details>
  );
}
