// Packs the Cloudflare worker and the fee wallet into one file.
import { existsSync } from 'node:fs';
import { build } from 'esbuild';

export async function bundle(options = {}) {
  const entry = ['../proxy/worker.js', 'proxy/worker.js'].find((p) => existsSync(p));
  const { outputFiles } = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', target: 'es2022', platform: 'browser', external: ['cloudflare:workers'], nodePaths: ['node_modules'], write: false, ...options });
  return outputFiles[0].text;
}
