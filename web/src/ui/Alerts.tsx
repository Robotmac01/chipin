import { useEffect, useRef, useState } from 'react';
import { type Alert, type Device, ago, clear, device, load, markRead, show, turnOff, turnOn, update } from '../lib/alerts.ts';
import { nameOf } from '../lib/book.ts';
import { useStore } from '../lib/store.tsx';

const EVERY = 15_000;

export function Alerts() {
  const { api, site, version } = useStore();
  const [items, setItems] = useState<Alert[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Device>(device);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const live = api && site === 'on' ? api : null;

  useEffect(() => { last.current = 0; setItems(live ? load(live.account).items : []); }, [live]);
  useEffect(() => {
    if (!live || Date.now() - last.current < EVERY) return;
    last.current = Date.now();
    live.list().then((bills) => {
      const { items: all, fresh } = update(live.account, bills, nameOf);
      setItems(all);
      // On screen, the bell is enough.
      if (document.hidden) for (const a of fresh) void show(a.title, a.text, a.bill).catch(() => {});
    }, () => {});
  }, [live, version]);
  useEffect(() => {
    if (!open) { if (live) setItems(load(live.account).items); return; }
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    const go = () => setOpen(false);
    addEventListener('pointerdown', away); addEventListener('keydown', key); addEventListener('hashchange', go);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); removeEventListener('hashchange', go); };
  }, [open, live]);

  const unread = items.filter((i) => !i.read).length;
  function toggle() {
    // The marks stay on screen while the list is open, and settle when it closes.
    if (!open && live) markRead(live.account);
    setState(device());
    setOpen(!open);
  }
  return (
    <div className="alerts" ref={box}>
      <button type="button" className="bell" ref={button} aria-expanded={open} aria-controls="alerts" onClick={toggle} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}>
        <svg key={unread} className={unread ? 'rings' : ''} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10ZM10 19.500a2.200 2.200 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {unread > 0 && <b aria-hidden="true">{unread > 9 ? '9+' : unread}</b>}
      </button>
      <span className="sr" role="status">{unread > 0 ? `${items[0].title}: ${items[0].text}` : ''}</span>
      {open && (
        <section id="alerts" className="alert-list" aria-label="Notifications">
          <div className="alert-top"><h2>Notifications</h2>{live && items.length > 0 && <button type="button" onClick={() => { clear(live.account); setItems([]); }}>Clear</button>}</div>
          {items.length > 0
            ? <ul>{items.map((i) => <li key={i.key}><a href={`/#bill-${i.bill}`} onClick={() => setOpen(false)} className={i.read ? '' : 'is-new'}><b>{i.title}</b><span>{i.text}</span><time dateTime={new Date(i.at * 1000).toISOString()}>{ago(i.at)}</time></a></li>)}</ul>
            : <p className="alert-none">{live ? 'You are all caught up.' : 'Connect your wallet to see updates on your bills.'}</p>}
          {state !== 'none' && live && (
            <div className="alert-device">
              <p><b>Alerts on this device</b><span>{state === 'blocked' ? 'Blocked. Allow them in your browser settings.' : 'Works while Chip In is open in a tab.'}</span></p>
              {state !== 'blocked' && <button type="button" role="switch" aria-checked={state === 'on'} aria-label="Alerts on this device" onClick={async () => setState(state === 'on' ? turnOff() : await turnOn().catch(device))}><i /></button>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
