// Writes the finished home page into index.html. On a weak line it shows in seconds, long before the app arrives.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const { home } = await vite.ssrLoadModule('/src/prerender.tsx');
  const page = readFileSync('dist/index.html', 'utf8'), empty = '<div id="root"></div>';
  if (!page.includes(empty)) throw new Error('index.html has no empty root.');
  writeFileSync('dist/index.html', page.replace(empty, () => `<div id="root">${home()}</div>`));
  console.log('Home page written');
} finally { await vite.close(); }
