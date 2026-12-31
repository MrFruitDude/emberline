import { readdirSync, rmSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Emberline serves these files itself, so their names never change. It sends an ETag with each,
// and a browser asks whether its copy is still good.
/** Which turntable pictures of the station there are, so the page never asks for a missing one. */
const turns = readdirSync(new URL('../page/things', import.meta.url))
  .map((name) => /^turn-(.+)\.avif$/.exec(name)?.[1])
  .filter(Boolean)
  .join(' ');

export default defineConfig({
  define: { __TURNS__: JSON.stringify(turns) },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'clear-old-files',
      apply: 'build',
      // Pieces get other names as the page grows, and Emberline would go on serving the old ones.
      buildStart() {
        const page = new URL('../page/', import.meta.url);
        for (const name of readdirSync(page)) if (/\.(js|css|html)(\.br)?$/.test(name)) rmSync(new URL(name, page));
      },
    },
  ],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  // Files that keep their form: the microphone's worklet has to be a script by itself.
  publicDir: 'public',
  build: {
    target: 'es2022',
    outDir: '../page',
    emptyOutDir: false,
    assetsDir: '',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: (file) => (file.names[0]?.endsWith('.css') ? 'app.css' : '[name][extname]'),
      },
    },
  },
  server: { proxy: Object.fromEntries(['/api', '/things', '/art'].map((p) => [p, `http://localhost:${process.env.HOME_PORT ?? 8150}`])) },
});
