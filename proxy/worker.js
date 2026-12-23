// A second address for Chip In, for networks that cannot reach Vercel. It serves the same live site and stores nothing.
const ORIGIN = 'https://chipin-bills.vercel.app';
const PASS = ['accept', 'accept-language', 'if-none-match', 'if-modified-since', 'range'];
export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const { pathname, search } = new URL(request.url);
    const headers = new Headers();
    for (const name of PASS) { const v = request.headers.get(name); if (v) headers.set(name, v); }
    const keep = pathname.startsWith('/assets/') || pathname.startsWith('/photos/');
    const target = new URL(pathname.replace(/^\/+/, '/') + search, ORIGIN);
    for (let go = 1; go <= 3; go++) {
      try {
        const page = await fetch(target, { method: request.method, headers, redirect: 'manual', cf: keep ? { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '300-599': 0 } } : undefined });
        if ((page.status >= 500 || page.status === 429 || page.status === 403) && go < 3) { console.warn('again', page.status, pathname); await page.body?.cancel(); continue; }
        if (page.status >= 400) console.warn('gave', page.status, pathname, page.headers.get('x-vercel-mitigated'));
        const out = new Response(page.body, page);
        out.headers.delete('set-cookie');
        return out;
      } catch (e) { console.error('failed', String(e), pathname); }
    }
    return new Response('Chip In is not answering. Try again in a minute.', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  },
};
