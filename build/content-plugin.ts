import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import fm from 'front-matter';
import type { Plugin } from 'vite';
import { parseDay } from '../src/schema.ts';

// front-matter is CommonJS, and its types put the callable one level too deep for nodenext.
const split = fm as unknown as (raw: string) => { attributes: unknown; body: string };

const root = path.resolve(import.meta.dirname, '..');
const DAY = /[\\/]content[\\/]days[\\/]\d{2}\.md$/;

function load(file: string) {
  const name = path.relative(root, file).replaceAll('\\', '/');
  let parsed: { attributes: unknown; body: string };
  try {
    parsed = split(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${name}: the header between the --- lines is not valid (${(e as Error).message.split('\n')[0]})`);
  }
  const day = parseDay(name, parsed.attributes, parsed.body);
  if (!/^art\/.+\.(svg|webp|avif|jpe?g|png)$/.test(day.art) || !existsSync(path.join(root, 'content', day.art))) {
    throw new Error(`${name}: "art" points to content/${day.art}, which is not an image in content/art/`);
  }
  return day;
}

/** Turns content/days/NN.md into validated modules, and fails the build by file name. */
export function contentPlugin(): Plugin {
  let building = false;
  return {
    name: 'advent-content',
    enforce: 'pre',
    configResolved(c) {
      building = c.command === 'build';
    },
    buildStart() {
      if (!building) return; // in dev, the error overlay reports the file you touched
      const problems: string[] = [];
      for (let d = 1; d <= 25; d++) {
        const file = path.join(root, 'content', 'days', `${String(d).padStart(2, '0')}.md`);
        try {
          if (!existsSync(file)) throw new Error(`content/days/${path.basename(file)}: file is missing`);
          load(file);
        } catch (e) {
          problems.push((e as Error).message);
        }
      }
      if (problems.length) this.error(`Content check failed:\n  ${problems.join('\n  ')}`);
    },
    load(id) {
      const file = id.split('?')[0];
      if (!DAY.test(file)) return;
      return { code: `export default ${JSON.stringify(load(file))}`, map: null, moduleType: 'js' };
    },
  };
}
