import { defineConfig, type Plugin } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

/**
 * Writes dist/sw.js after the build with a precache list of every emitted file
 * plus everything in /public, versioned by a hash of that list, so the app
 * works fully offline after the first visit.
 */
function offlineServiceWorker(): Plugin {
  return {
    name: 'book-cricket-offline-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = new Set<string>(['./', './index.html']);
      for (const name of Object.keys(bundle)) if (!name.endsWith('.map')) files.add('./' + name);
      const walk = (dir: string, prefix = '') => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f);
          if (statSync(p).isDirectory()) walk(p, prefix + f + '/');
          else if (f !== 'sw-template.js') files.add('./' + prefix + f);
        }
      };
      walk('public');
      const list = [...files].sort();
      const version = createHash('sha1').update(list.join('|') + Date.now()).digest('hex').slice(0, 10);
      const tpl = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(list, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: tpl });
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, sourcemap: false },
  plugins: [offlineServiceWorker()],
  test: { include: ['tests/unit/**/*.test.ts'] },
} as any);
