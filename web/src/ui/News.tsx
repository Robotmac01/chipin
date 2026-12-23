import { useEffect, useRef } from 'react';
import { type Alert, ago, announce, hrefOf, say, show, update, updateGroups } from '../lib/alerts.ts';
import { nameOf, shorten } from '../lib/book.ts';
import { useApp } from '../lib/store.tsx';
import { Face } from './Face.tsx';
import { Sign } from './Island.tsx';

const away = (a: Alert) => (a.kind === 'tx' ? { target: '_blank', rel: 'noopener noreferrer' } : {});

/** One line of history. A person comes first when the news is about a person. */
export function NewsLine({ a, now, fresh = false }: { a: Alert; now: number; fresh?: boolean }) {
  const unnamed = a.who && !nameOf(a.who);
  return <li><a href={hrefOf(a)} {...away(a)}>{a.who ? <Face address={a.who} size={40} /> : <Sign kind={a.kind ?? 'bill'} />}<span><b>{a.who ? say(a, nameOf) : a.title}</b><small>{a.who ? a.title : a.text}</small></span>{fresh && <i className="dot is-hot" role="img" aria-label="New" />}<time dateTime={new Date(a.at * 1000).toISOString()}>{ago(a.at, now)}</time></a>{unnamed && <a className="pill" href="#people">Add name</a>}</li>;
}

/** Watches your bills, plans and pots, and says what changed as it happens. */
export function News() {
  const { api, site, version } = useApp();
  const last = useRef({ bills: 0, groups: 0 }), live = site === 'on' ? api : null;
  useEffect(() => { last.current = { bills: 0, groups: 0 }; }, [live]);
  useEffect(() => {
    if (!live) return;
    const now = Date.now(), tell = (fresh: Alert[]) => {
      // After a long time away, one line is enough. The rest is in History.
      if (fresh.length > 3) announce([{ key: `many-${now}`, bill: 0, title: `${fresh.length} updates`, text: 'While you were away', at: now / 1000, read: true, to: 'activity' }]); else announce(fresh);
      if (document.hidden) for (const a of fresh) void show(a.title, say(a, (x) => nameOf(x) || shorten(x)), a.to ?? `bill-${a.bill}`).catch(() => {});
    };
    if (now - last.current.bills >= 15_000) { last.current.bills = now; live.list().then((all) => tell(update(live.account, all)), () => {}); }
    if (now - last.current.groups >= 45_000) {
      last.current.groups = now;
      import('../lib/plans.ts').then((l) => l.listPlans(live.account)).then((all) => tell(updateGroups(live.account, 'plan', all)), () => {});
      import('../lib/pots.ts').then((l) => l.listPots(live.account)).then((all) => tell(updateGroups(live.account, 'pot', all)), () => {});
    }
  }, [live, version]);
  return null;
}
