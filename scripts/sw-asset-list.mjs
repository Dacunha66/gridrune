// Vite plugin: writes the names of this build's program files into dist/sw.js (BUILD_ASSETS), so the service worker
// can remove the saved files of earlier releases when it updates – otherwise every update adds files to the device
// and nothing is ever freed (see public/sw.js). Plain JavaScript: the build runs it in Node.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function swAssetList() {
  let outDir = 'dist';
  const files = [];
  return {
    name: 'gridrune-sw-asset-list',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    generateBundle(_o, bundle) {
      for (const f of Object.keys(bundle)) if (f.startsWith('assets/')) files.push(f.slice('assets/'.length));
    },
    closeBundle() {
      const sw = join(outDir, 'sw.js');
      const text = readFileSync(sw, 'utf8');
      const marker = 'const BUILD_ASSETS = null;';
      if (!text.includes(marker)) throw new Error('sw.js: BUILD_ASSETS marker missing');
      writeFileSync(sw, text.replace(marker, `const BUILD_ASSETS = ${JSON.stringify([...new Set(files)].sort())};`));
    },
  };
}
