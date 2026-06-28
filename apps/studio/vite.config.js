import { defineConfig } from 'vite';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

export default defineConfig({
  root: resolve(__dirname),
  base: '/studio/',
  publicDir: resolve(__dirname, 'public'),
  resolve: {
    alias: {
      '@core': resolve(root, 'packages/core'),
      '@media': resolve(root, 'packages/media'),
      '@package-format': resolve(root, 'packages/package-format'),
      '@template-runtime': resolve(root, 'packages/template-runtime'),
      '@templates': resolve(root, 'templates'),
    }
  },
  server: {
    port: 3001,
    open: true
  },
  build: {
    outDir: resolve(root, 'dist/studio'),
    emptyOutDir: true
  }
});
