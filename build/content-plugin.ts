import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import fm from 'front-matter';
import type { Plugin } from 'vite';
import { bodyProblems } from '../src/embeds.ts';
import { parseDay } from '../src/schema.ts';

// front-matter is CommonJS, and its types put the callable one level too deep for nodenext.
const split = fm as unknown as (raw: string) => { attributes: unknown; body: string };

const root = path.resolve(import.meta.dirname, '..');
/** The day files, and the template that shows every kind of content. */
const DAY = /[\\/]content[\\/](days[\\/](\d{2}|23_new)|TEMPLATE)\.md$/;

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
  const problems = bodyProblems(day.body, (media) => existsSync(path.join(root, 'content', media)));
  if (problems.length) throw new Error(`${name}: ${problems.join('; ')}`);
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
      // 26.md is the real message behind the star; 25.md is what it shows until the real day.
      const days = Array.from({ length: 26 }, (_, i) => `content/days/${String(i + 1).padStart(2, '0')}.md`);
      // 23_new.md, if it is there, is day 23 once the heart has been seen (see src/content.ts).
      const later = ['content/days/23_new.md'].filter((name) => existsSync(path.join(root, name)));
      for (const name of [...days, ...later, 'content/TEMPLATE.md']) {
        const file = path.join(root, name);
        try {
          if (!existsSync(file)) throw new Error(`${name}: file is missing`);
          load(file);
        } catch (e) {
          problems.push((e as Error).message);
        }
      }
      if (problems.length) this.error(`Content check failed:\n  ${problems.join('\n  ')}`);
    },
    load(id) {
      const [file, query] = id.split('?');
      // ?raw is the editor in ?test asking for the file as written.
      if (!DAY.test(file) || query?.includes('raw')) return;
      return { code: `export default ${JSON.stringify(load(file))}`, map: null, moduleType: 'js' };
    },
  };
}
