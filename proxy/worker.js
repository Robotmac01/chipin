// Chip In on Cloudflare. It keeps its own full copy of the site in Workers KV, so it works even when the build host is down.
// The build host is only asked whether there is a newer version.
import { gas } from './purse.js';
export { Purse } from './purse.js';

const ORIGIN = 'https://chipin-bills.vercel.app', STEP = 36;
const fixed = (p) => p.startsWith('/assets/');
const grab = (path) => fetch(ORIGIN + path, { redirect: 'manual', signal: AbortSignal.timeout(fixed(path) ? 25000 : 6000) });
// Named files never change, so one copy is enough. Everything else is stored per version.
const place = (path, version) => (fixed(path) ? path : version + path);

async function keep(env, path, version) {
  const res = await grab(path);
  if (res.status !== 200 && path !== '/404.html') throw new Error(res.status + ' ' + path);
  const own = {};
  for (const k of ['content-type', 'cache-control']) if (res.headers.get(k)) own[k] = res.headers.get(k);
  await env.SITE.put(place(path, version), await res.arrayBuffer(), { metadata: own });
}
// The security headers are the same for every file and too long to store beside each one, so each version keeps one set.
const SAFETY = ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy'];
async function keepSafety(env, version) {
  const res = await grab('/'), set = {};
  for (const k of SAFETY) { const v = res.headers.get(k); if (!v) throw new Error('Missing header ' + k); set[k] = v; }
  await env.SITE.put(version + ':headers', JSON.stringify(set));
}
const seen = new Map();
async function safety(env, version) {
  if (!seen.has(version)) { const set = await env.SITE.get(version + ':headers', 'json'); if (!set) return null; seen.set(version, set); }
  return seen.get(version);
}
// Copies a new version a few files at a time, and switches to it only once every file is here.
async function sync(env) {
  const res = await grab('/files.json');
  if (!res.ok) throw new Error('No file list: ' + res.status);
  const text = await res.text(), files = JSON.parse(text), sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const version = [...new Uint8Array(sum)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
  const now = await env.SITE.get('now');
  if (now === version) return { version, left: 0 };
  const have = new Set();
  for (const prefix of ['/assets/', version + '/']) { let cursor; do { const l = await env.SITE.list({ prefix, cursor }); l.keys.forEach((k) => have.add(k.name)); cursor = l.list_complete ? undefined : l.cursor; } while (cursor); }
  const missing = files.filter((f) => !have.has(place(f, version))), batch = missing.slice(0, STEP);
  // Six at a time is the most one run may have open.
  for (let i = 0; i < batch.length; i += 6) await Promise.all(batch.slice(i, i + 6).map((f) => keep(env, f, version)));
  if (missing.length > batch.length) return { version, left: missing.length - batch.length };
  await keepSafety(env, version);
  await env.SITE.put('now', version);
  return { version, left: 0, switched: true };
}
async function serve(env, request, path, version) {
  const [file, set] = await Promise.all([env.SITE.getWithMetadata(place(path, version), { type: 'stream', cacheTtl: fixed(path) ? 86400 : 300 }), safety(env, version)]);
  return file.value && set ? new Response(request.method === 'HEAD' ? null : file.value, { headers: { ...set, ...file.metadata } }) : null;
}
export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/gas') return gas(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const { pathname } = new URL(request.url), path = pathname === '/' ? '/index.html' : pathname;
    const version = await env.SITE.get('now', { cacheTtl: 30 });
    if (version) {
      const hit = await serve(env, request, path, version);
      if (hit) return hit;
      const lost = await serve(env, request, '/404.html', version);
      if (lost) return new Response(lost.body, { status: 404, headers: lost.headers });
    }
    try { const res = await grab(path === '/index.html' ? '/' : path), out = new Response(res.body, res); out.headers.delete('set-cookie'); return out; } catch (e) { console.error(String(e), path); }
    return new Response('Chip In is not answering. Try again in a minute.', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  },
  async scheduled(event, env) { const r = await sync(env); if (r.left || r.switched) console.log('copy', JSON.stringify(r)); },
};
