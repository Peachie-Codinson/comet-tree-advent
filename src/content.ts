import { accentFor, DAYS } from './config';
import type { DayFile } from './schema';

// build/content-plugin.ts splits and validates the front-matter of each file.
const files = import.meta.glob<DayFile>('../content/days/*.md', { eager: true, import: 'default' });
const art = import.meta.glob<string>('../content/art/*.{svg,webp,avif,jpg,jpeg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
});

export interface Day extends DayFile {
  day: number;
  artUrl: string;
  color: string;
}

export const days: Day[] = Array.from({ length: DAYS }, (_, i) => {
  const day = i + 1;
  const file = files[`../content/days/${String(day).padStart(2, '0')}.md`];
  return { ...file, day, artUrl: art[`../content/${file.art}`], color: accentFor(day, file.accent) };
});

export const getDay = (day: number) => days[day - 1];

const preloaded = new Set<number>();
/** Today's art and its neighbors. Everything else loads when it is needed. */
export function preloadArt(center: number) {
  for (const d of [center, center - 1, center + 1]) {
    if (d < 1 || d > DAYS || preloaded.has(d)) continue;
    preloaded.add(d);
    new Image().src = getDay(d).artUrl;
  }
}
