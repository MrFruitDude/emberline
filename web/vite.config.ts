import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Emberline serves these files itself, so their names never change. It sends an ETag with each,
// and a browser asks whether its copy is still good.
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
  server: { proxy: { '/api': 'http://localhost:8150', '/things': 'http://localhost:8150' } },
});
