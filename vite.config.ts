import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// Two entry points:
//   newtab.html          -> the New Tab page (chrome_url_overrides)
//   src/background/index -> the MV3 service worker, emitted at a fixed path
//                           (background.js) so manifest.json can point at it.
// Everything is self-contained: no inline scripts, no remote code, which keeps
// us inside MV3's default content security policy.
export default defineConfig(({ mode }) => ({
  plugins: [preact()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    sourcemap: mode === 'development',
    minify: mode !== 'development',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        newtab: resolve(import.meta.dirname, 'newtab.html'),
        background: resolve(import.meta.dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  test: {
    environment: 'node',
  },
}));
