import { defineConfig } from 'vite';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

export default defineConfig({
  root: resolve(__dirname),
  publicDir: false,
  server: {
    port: 3002,
    open: true
  },
  build: {
    outDir: resolve(root, 'dist/landing'),
    emptyOutDir: true
  }
});
