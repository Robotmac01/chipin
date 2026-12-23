import { useEffect, useRef } from 'react';
import { Icon } from './Shell.tsx';
import './glass.css';

const ROWS = [
  ['newplan', 'Find a place', 'See what everyone can afford, without asking.', 'M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM9.500 10l1.800 1.800 3.200-3.300'],
  ['new', 'Split a bill', 'Secret limits, a fair share each.', 'M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9.500 8.500h5M9.500 12.500h5'],
  ['newpot', 'Start a pot', 'Nobody sees who gave what.', 'M5 10h14v7a3.500 3.500 0 0 1-3.500 3.500h-7A3.500 3.500 0 0 1 5 17zM3.500 10h17'],
  ['send', 'Send or request', 'The amount stays between you two.', 'M20 4 3.500 10.500l7 3 3 7zM10.500 13.500 20 4'],
];

/** Everything you can start, on glass over the page you are on. */
export function StartMenu({ open, close }: { open: boolean; close(): void }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!open) return;
    const from = document.activeElement as HTMLElement | null;
    list.current?.querySelector('a')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key); addEventListener('hashchange', close);
    return () => { removeEventListener('keydown', key); removeEventListener('hashchange', close); from?.focus({ preventScroll: true }); };
  }, [open, close]);
  return (
    <div className={`start-menu ${open ? 'is-open' : ''}`} inert={!open}>
      <div className="start-veil" onClick={close} />
      <ul ref={list} id="start-menu" aria-label="Start something">{ROWS.map(([to, name, line, d], i) => <li key={to} style={{ '--i': i } as React.CSSProperties}><a href={`/#${to}`} onClick={close}><i><Icon d={d} size={22} /></i><span><b>{name}</b><small>{line}</small></span></a></li>)}</ul>
    </div>
  );
}
