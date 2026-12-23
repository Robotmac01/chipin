import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The address people use. Shared links and previews point here.
const home = 'https://chipin.mobin-api.workers.dev';

export default defineConfig({
  base: '/',
  plugins: [react(), {
    name: 'head',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const font = Object.keys(bundle ?? {}).find((f) => /latin-wght-normal.*woff2$/.test(f) && !f.includes('ext'));
        const worker = Object.keys(bundle ?? {}).find((f) => /encrypt\.worker.*\.js$/.test(f));
        return { html: html.replaceAll('https://chipin.local', home), tags: [
          ...(font ? [{ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${font}`, crossorigin: '' }, injectTo: 'head-prepend' as const }] : []),
          ...(worker ? [{ tag: 'meta', attrs: { name: 'encryptor', content: `/${worker}` }, injectTo: 'head' as const }] : []),
        ] };
      },
    },
  }],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@zama-fhe/sdk', '@fhevm/sdk'] },
  build: { rollupOptions: { input: ['index.html', '404.html'] }, target: 'es2022', chunkSizeWarningLimit: 6000 },
});
