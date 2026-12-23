import { useCallback, useEffect, useState } from 'react';
import type { Address } from 'viem';
import { nameOf, shorten } from '../lib/book.ts';
import { useFace } from '../lib/cache.ts';
import type { Table } from '../lib/faces.ts';
import { useApp } from '../lib/store.tsx';
import './face.css';

const TONES = [['#8c1f40', '#f0b8c4'], ['#24594b', '#a9d9c4'], ['#8a5312', '#f3cf94'], ['#3b4a86', '#bcc7f2'], ['#6b3a75', '#e2bdea'], ['#2c6272', '#a8dbe6']];
const slice = (from: number, to: number) => {
  const at = (t: number) => `${(20 + 26 * Math.cos(t)).toFixed(1)} ${(20 + 26 * Math.sin(t)).toFixed(1)}`;
  return `M20 20L${at(from)}A26 26 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(to)}Z`;
};
/** A person. Their photo once you have opened it, and until then a pattern drawn from their address, so no two look alike. */
export function Face({ address, you = false, size = 40 }: { address: string; you?: boolean; size?: number }) {
  const face = useFace(address), label = you ? 'You' : nameOf(address) || shorten(address);
  if (face?.photo) return <img className="ava" src={face.photo} width={size} height={size} alt={label} title={label} />;
  const n = Number.parseInt(address.slice(-8), 16) || 0, [deep, pale] = TONES[n % TONES.length], turn = ((n >>> 4) % 63) / 10, wide = 1.3 + ((n >>> 10) % 16) / 10;
  return <svg className="ava" viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={label}><title>{label}</title><rect width="40" height="40" fill={deep} /><path d={slice(turn, turn + wide)} fill={pale} /><path d={slice(turn + wide + 0.5, turn + wide + 1.6)} fill="#fff" opacity=".35" /></svg>;
}
export function FaceRow({ people, me, seats = 0, size = 34, max = 7 }: { people: string[]; me: string; seats?: number; size?: number; max?: number }) {
  return <span className="face-row">{people.slice(0, max).map((a) => <Face key={a} address={a} you={a.toLowerCase() === me.toLowerCase()} size={size} />)}{people.length > max && <b>+{people.length - max}</b>}{Array.from({ length: seats }, (_, i) => <i key={i} style={{ width: size, height: size }} aria-hidden="true" />)}</span>;
}

/** Keeps the photos of a group up to date, and says what is still closed. Never asks the wallet by itself. */
export function useTable(people: string[]) {
  const { api, version } = useApp(), who = [...new Set(people.map((a) => a.toLowerCase()))].sort().join();
  const [table, setTable] = useState<Table>({ ready: [], closed: 0, hidden: false });
  const look = useCallback(async () => {
    const f = await import('../lib/faces.ts'), list = who ? (who.split(',') as Address[]) : [];
    let now = await f.look(api.kit, list);
    if (now.ready.length && (await f.signed(api.kit))) { await f.open(api.kit, now.ready); now = await f.look(api.kit, list); }
    setTable(now);
  }, [api, who]);
  // Photos change rarely, so look once a minute rather than on every refresh.
  const minute = Math.floor(version / 9);
  useEffect(() => { look().catch(() => {}); }, [look, minute]);
  const show = async () => { const f = await import('../lib/faces.ts'); await f.open(api.kit, table.ready); await look(); };
  return { table, look, show };
}

/** On a bill: open the photos you may see, or introduce everyone at the table to each other. */
export function TablePhotos({ bill, people }: { bill: number; people: string[] }) {
  const { api, run, busy, step } = useApp(), { table, look, show } = useTable(people), mine = useFace(api.account);
  const meet = () => run('meet', async (onStep) => { const f = await import('../lib/faces.ts'); await f.introduce(api.kit, bill, onStep); await look(); });
  if (table.ready.length) return <div className="photo-note"><span>{table.ready.length === 1 ? 'A photo is' : `${table.ready.length} photos are`} ready for you.</span><button type="button" className="pill" disabled={Boolean(busy)} onClick={() => run('faces', show)}>{busy === 'faces' ? 'Opening' : 'See who is here'}</button></div>;
  if (table.closed || table.hidden) return <div className="photo-note"><span>{table.closed ? `${table.closed} ${table.closed === 1 ? 'person has a photo' : 'people have photos'} you cannot see yet.` : 'Someone here cannot see your photo yet.'} One tap shows everyone to everyone on this bill.</span><button type="button" className="pill" disabled={Boolean(busy)} onClick={meet}>{busy === 'meet' ? step || 'Opening' : 'Introduce everyone'}</button></div>;
  if (!mine) return <div className="photo-note"><span>Add your photo so friends know it is you.</span><a className="pill" href="#me">Add photo</a></div>;
  return null;
}
