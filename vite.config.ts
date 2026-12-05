/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { buildManifest } from './manifest.config';

const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'));
const repoUrl: string = (typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? '')
  .replace(/^git\+/, '')
  .replace(/\.git$/, '');

/** Emits dist/manifest.json from manifest.config.ts + .env(.local). */
function manifestPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'monolith-manifest',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: JSON.stringify(buildManifest({ version: pkg.version, ...env }), null, 2),
      });
    },
  };
}

// Two entry points: newtab.html (chrome_url_overrides) and the service worker,
// emitted at a fixed path so the manifest can reference it. No inline scripts
// and no remote code, so we stay inside MV3's default content security policy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  return {
    plugins: [preact(), manifestPlugin(env)],
    define: { __REPO_URL__: JSON.stringify(repoUrl) },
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
          entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
        },
      },
    },
    test: { environment: 'node' },
  };
});
