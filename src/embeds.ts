// With its extension: the build plugin loads this file in Node too.
import { youtubeId } from './schema.ts';

/**
 * Message media, shared by the reader (src/ui/Media.tsx) and the build check (build/content-plugin.ts).
 *
 *   ![alt](../media/photo.jpg "caption")   image, GIF, video or audio, chosen by extension
 *   https://x.com/user/status/123          a bare link on its own line becomes an embed
 */

export type Embed =
  | { kind: 'youtube'; id: string; start?: number }
  | { kind: 'playlist'; ids: string[]; list?: string }
  | { kind: 'vimeo'; id: string; hash?: string }
  | { kind: 'tiktok'; id: string }
  | { kind: 'x'; id: string }
  | { kind: 'instagram'; type: 'p' | 'reel' | 'tv'; code: string }
  | { kind: 'spotify'; type: string; id: string };

export const EMBED_NAMES: Record<Embed['kind'], string> = {
  youtube: 'YouTube video',
  playlist: 'YouTube playlist',
  vimeo: 'Vimeo video',
  tiktok: 'TikTok video',
  x: 'Post on X',
  instagram: 'Instagram post',
  spotify: 'Spotify player',
};

/** "90", "90s", "1m30s", "1h2m3s" to seconds. */
function seconds(t: string | null): number | undefined {
  if (!t) return undefined;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  if (!m || !t) return undefined;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/**
 * A YouTube playlist: a saved one (/playlist?list=PL..., or a video opened from it), or a list of videos with no
 * saved playlist behind it (/watch_videos?video_ids=a,b,c). Mixes (RD...) and temporary lists (TL...) are made per
 * viewer or expire, so a video opened from one stays a single video.
 */
function playlistFor(url: URL, host: string, path: string | undefined): Embed | undefined {
  if (host !== 'youtube.com') return undefined;
  if (path === 'watch_videos') {
    const ids = (url.searchParams.get('video_ids') ?? '').split(',').filter((id) => /^[\w-]{11}$/.test(id));
    return ids.length ? { kind: 'playlist', ids } : undefined;
  }
  const list = url.searchParams.get('list') ?? '';
  if ((path !== 'playlist' && path !== 'watch') || !/^(PL|OLAK5uy_|UU|FL)[\w-]+$/.test(list)) return undefined;
  const first = youtubeId(url.href);
  return { kind: 'playlist', ids: first ? [first] : [], list };
}

/** The embed for a link, or undefined if it is an ordinary link. */
export function embedFor(href: string): Embed | undefined {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
  const host = url.hostname.replace(/^(www|m|mobile|vm|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  const playlist = playlistFor(url, host, parts[0]);
  if (playlist) return playlist;

  const yt = youtubeId(href);
  if (yt) return { kind: 'youtube', id: yt, start: seconds(url.searchParams.get('t') ?? url.searchParams.get('start')) };

  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) return { kind: 'vimeo', id: parts[0], hash: parts[1] };
  if (host === 'player.vimeo.com' && parts[0] === 'video') return { kind: 'vimeo', id: parts[1], hash: url.searchParams.get('h') ?? undefined };

  if (host === 'tiktok.com') {
    // tiktok.com/@user/video/123, /embed/v2/123, /player/v1/123
    const at = parts.findIndex((p) => p === 'video' || p === 'v2' || p === 'v1');
    const id = at >= 0 ? parts[at + 1] : undefined;
    if (id && /^\d+$/.test(id)) return { kind: 'tiktok', id };
  }

  if (host === 'x.com' || host === 'twitter.com') {
    const at = parts.indexOf('status');
    if (at >= 0 && /^\d+$/.test(parts[at + 1] ?? '')) return { kind: 'x', id: parts[at + 1] };
  }

  if (host === 'instagram.com') {
    const at = parts.findIndex((p) => p === 'p' || p === 'reel' || p === 'tv');
    if (at >= 0 && parts[at + 1]) return { kind: 'instagram', type: parts[at] as 'p' | 'reel' | 'tv', code: parts[at + 1] };
  }

  if (host === 'open.spotify.com') {
    const rest = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
    const [type, id] = rest[0] === 'embed' ? rest.slice(1) : rest;
    if (['track', 'album', 'playlist', 'episode', 'show', 'artist'].includes(type) && id) return { kind: 'spotify', type, id };
  }
  return undefined;
}

/** Short links redirect on the server, so the page cannot tell what they point to. */
export const SHORT_LINK = /^https?:\/\/(vm\.tiktok\.com|(www\.)?tiktok\.com\/t\/|t\.co\/|spotify\.link\/|youtube\.com\/clip\/)/i;

export type MediaKind = 'image' | 'video' | 'audio';
const EXT: Record<string, MediaKind> = {
  mp4: 'video',
  webm: 'video',
  mov: 'video',
  m4v: 'video',
  ogv: 'video',
  mp3: 'audio',
  m4a: 'audio',
  aac: 'audio',
  ogg: 'audio',
  oga: 'audio',
  opus: 'audio',
  wav: 'audio',
  flac: 'audio',
};
export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg'];

/** What an ![image](...) target is, from its file extension. Anything unknown is treated as an image. */
export function mediaKind(src: string): MediaKind {
  const ext = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(src)?.[1].toLowerCase() ?? '';
  return EXT[ext] ?? 'image';
}

/** "../media/a.jpg", "./media/a.jpg" or "media/a.jpg" to "media/a.jpg"; undefined if it is not in content/media. */
export function localMedia(src: string): string | undefined {
  const path = src.trim().replace(/^(\.\.?\/)+/, '');
  return path.startsWith('media/') ? decodeURI(path) : undefined;
}

/**
 * Problems with a message body that the build should stop on: missing local files, short links,
 * and files of a kind the reader cannot play.
 */
export function bodyProblems(markdown: string, exists: (contentPath: string) => boolean): string[] {
  const problems: string[] = [];
  // <!-- notes --> never reach the card, so examples in them are fine.
  const body = markdown.replace(/<!--[\s\S]*?(-->|$)/g, '');
  // Targets of [text](target) and ![alt](target), with or without <angle brackets>.
  for (const [, target] of body.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const local = localMedia(target);
    if (local) {
      const ext = /\.([a-z0-9]+)$/i.exec(local)?.[1].toLowerCase() ?? '';
      if (!IMAGE_EXT.includes(ext) && !(ext in EXT)) problems.push(`"${target}" is not an image, video or audio file`);
      else if (!exists(local)) problems.push(`"${target}" is not in content/media/`);
    }
    if (SHORT_LINK.test(target)) problems.push(`"${target}" is a short link; open it and copy the full address`);
  }
  for (const line of body.split('\n')) {
    const bare = line.trim();
    if (/^https?:\/\/\S+$/.test(bare) && SHORT_LINK.test(bare))
      problems.push(`"${bare}" is a short link; open it and copy the full address`);
  }
  return [...new Set(problems)];
}
