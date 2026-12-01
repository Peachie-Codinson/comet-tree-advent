import { accentFor, DAYS } from './config';
import { localMedia } from './embeds';
import type { DayFile } from './schema';

// build/content-plugin.ts splits and validates the front-matter of each file.
const files = import.meta.glob<DayFile>('../content/days/*.md', { eager: true, import: 'default' });
const art = import.meta.glob<string>('../content/art/*.{svg,webp,avif,jpg,jpeg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
});

// Pictures, video and sound for the messages, referenced as ../media/name.ext from a day file.
const media = import.meta.glob<string>('../content/media/**/*', { eager: true, query: '?url', import: 'default' });

/** A message's media path to the address it is served at. Web addresses pass through. */
export function mediaUrl(src: string) {
  const local = localMedia(src);
  return local ? (media[`../content/${local}`] ?? src) : src;
}

/** Whether content/<path> is in content/media/, for the editor's checks. */
export const hasMedia = (path: string) => `../content/${path}` in media;

/** content/art/... to its address, or undefined if there is no such picture. */
export const artUrl = (path: string): string | undefined => art[`../content/${path}`];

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
