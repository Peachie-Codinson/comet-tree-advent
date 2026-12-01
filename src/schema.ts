/** Front-matter rules. They run at build time (build/content-plugin.ts), so a typo fails the build. */
/** Ornament shapes and bauble patterns a day can pick in its header. Day 25 is always the star. */
export const ORNAMENTS = ['bauble', 'star', 'snowman', 'bell', 'angel', 'tree', 'gift', 'cane'] as const;
export const PATTERNS = ['plain', 'stripes', 'dots', 'swirl', 'band', 'segments'] as const;
export type OrnamentShape = (typeof ORNAMENTS)[number];
export type OrnamentPattern = (typeof PATTERNS)[number];

export interface DayMeta {
  title: string;
  art: string;
  artAlt: string;
  youtube?: string;
  youtubeStart?: number;
  accent?: string;
  ornament?: OrnamentShape;
  pattern?: OrnamentPattern;
}

export interface DayFile extends DayMeta {
  body: string;
}

/** A bare ID, or any usual YouTube URL, to the 11-character video ID. */
export function youtubeId(value: string): string | undefined {
  const v = value.trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const [, first, second] = url.pathname.split('/');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = first;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (first === 'watch') id = url.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v'].includes(first)) id = second;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

export function parseDay(file: string, attributes: unknown, body: string): DayFile {
  const a = (attributes ?? {}) as Record<string, unknown>;
  const has = (key: string) => a[key] != null && a[key] !== '';
  const fail = (why: string): never => {
    throw new Error(`${file}: ${why}`);
  };
  const required = (key: string): string => {
    const v = a[key];
    return typeof v === 'string' && v.trim() ? v.trim() : fail(`missing required field "${key}" (text)`);
  };

  const day: DayFile = {
    title: required('title'),
    art: required('art'),
    artAlt: required('artAlt'),
    body: body.trim(),
  };

  if (has('youtube')) {
    day.youtube = youtubeId(String(a.youtube)) ?? fail(`"youtube" is not a YouTube link or video ID: ${String(a.youtube)}`);
  }
  if (has('youtubeStart')) {
    const start = Number(a.youtubeStart);
    if (!Number.isFinite(start) || start < 0) fail('"youtubeStart" must be a number of seconds');
    day.youtubeStart = Math.floor(start);
  }
  if (has('accent')) {
    const accent = String(a.accent);
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(accent)) fail('"accent" must be a quoted hex color such as "#E8B04B"');
    day.accent = accent;
  }
  const oneOf = <T extends string>(key: 'ornament' | 'pattern', list: readonly T[]): T | undefined => {
    if (!has(key)) return undefined;
    const v = String(a[key]).trim().toLowerCase();
    return (list as readonly string[]).includes(v) ? (v as T) : fail(`"${key}" must be one of: ${list.join(', ')}`);
  };
  const ornament = oneOf('ornament', ORNAMENTS);
  const pattern = oneOf('pattern', PATTERNS);
  if (ornament) day.ornament = ornament;
  if (pattern) day.pattern = pattern;
  return day;
}
