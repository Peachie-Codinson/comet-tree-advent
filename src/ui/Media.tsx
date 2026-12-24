import { createContext, useContext, useEffect, useRef, useState } from 'react';
import LiteYouTubeEmbed from 'react-lite-youtube-embed';
import 'react-lite-youtube-embed/dist/LiteYouTubeEmbed.css';
import { mediaUrl } from '../content';
import { EMBED_NAMES, mediaKind, type Embed } from '../embeds';

/**
 * False while the reading panel waits hidden behind the card: embeds hold their space but load nothing,
 * so third-party players never compete with the card as it turns over.
 */
export const EmbedsLive = createContext(true);

interface MediaProps {
  src: string;
  alt: string;
  title?: string;
  /** On a line of its own: full width, with the title as a caption. */
  block?: boolean;
}

/** ![alt](src "title"): an image or GIF, a video or a sound, by file extension. */
export function Media({ src, alt, title, block = false }: MediaProps) {
  const url = mediaUrl(src);
  const kind = mediaKind(src);
  const label = alt || title || undefined;
  const el =
    kind === 'video' ? (
      <video className="media" src={url} controls playsInline preload="metadata" aria-label={label} />
    ) : kind === 'audio' ? (
      <audio className="media media-audio" src={url} controls preload="metadata" aria-label={label} />
    ) : (
      <img className="media" src={url} alt={alt} title={block ? undefined : title} loading="lazy" decoding="async" />
    );
  if (!block) return el;
  return (
    <figure className={`figure figure-${kind}`}>
      {el}
      {title && <figcaption>{title}</figcaption>}
    </figure>
  );
}

/** A post or player from a bare link. The iframe sources are built from parsed IDs, never from the link itself. */
export function EmbedBlock({ embed, href }: { embed: Embed; href: string }) {
  const live = useContext(EmbedsLive);
  const name = EMBED_NAMES[embed.kind];

  if (embed.kind === 'youtube') {
    return (
      <div className="embed embed-video">
        <LiteYouTubeEmbed
          id={embed.id}
          title={name}
          params={embed.start ? `start=${embed.start}` : ''}
          poster="hqdefault"
          webp
        />
      </div>
    );
  }

  // A playlist with a known first video shows that video's picture, and loads the player when it is played.
  if (embed.kind === 'playlist' && embed.ids.length) {
    const [first, ...rest] = embed.ids;
    const count = embed.list ? '' : ` (${embed.ids.length} videos)`;
    return (
      <div className="embed embed-video">
        <LiteYouTubeEmbed
          id={first}
          title={name}
          params={embed.list ? `list=${embed.list}` : rest.length ? `playlist=${rest.join(',')}` : ''}
          poster="hqdefault"
          webp
        />
        <a className="embed-link" href={href} target="_blank" rel="noreferrer">
          Open the playlist on YouTube{count}
        </a>
      </div>
    );
  }

  const frame = frameFor(embed);
  return (
    <div className={`embed ${frame.className}`}>
      {live && <Frame src={frame.src} title={name} resizes={frame.resizes} />}
      <a className="embed-link" href={href} target="_blank" rel="noreferrer">
        Open on {frame.site}
      </a>
    </div>
  );
}

function frameFor(embed: Exclude<Embed, { kind: 'youtube' }>) {
  switch (embed.kind) {
    case 'playlist':
      return {
        src: `https://www.youtube-nocookie.com/embed/videoseries?list=${embed.list}`,
        className: 'embed-video',
        site: 'YouTube',
        resizes: false,
      };
    case 'vimeo':
      return {
        src: `https://player.vimeo.com/video/${embed.id}?dnt=1${embed.hash ? `&h=${embed.hash}` : ''}`,
        className: 'embed-video',
        site: 'Vimeo',
        resizes: false,
      };
    case 'tiktok':
      return {
        src: `https://www.tiktok.com/player/v1/${embed.id}?description=1&music_info=1&rel=0`,
        className: 'embed-tiktok',
        site: 'TikTok',
        resizes: false,
      };
    case 'x':
      return {
        src: `https://platform.twitter.com/embed/Tweet.html?id=${embed.id}&dnt=true&theme=light`,
        className: 'embed-post',
        site: 'X',
        resizes: true,
      };
    case 'instagram':
      return {
        src: `https://www.instagram.com/${embed.type}/${embed.code}/embed/captioned/`,
        className: 'embed-post embed-instagram',
        site: 'Instagram',
        resizes: true,
      };
    case 'spotify':
      return {
        src: `https://open.spotify.com/embed/${embed.type}/${embed.id}`,
        className: embed.type === 'track' || embed.type === 'episode' ? 'embed-spotify embed-spotify-small' : 'embed-spotify',
        site: 'Spotify',
        resizes: false,
      };
  }
}

/** X and Instagram report their content's height by postMessage; follow it so the post is never cut off. */
function Frame({ src, title, resizes }: { src: string; title: string; resizes: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    if (!resizes) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      let data: unknown = e.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      const d = data as {
        'twttr.embed'?: { method?: string; params?: { height?: number }[] };
        type?: string;
        details?: { height?: number };
      };
      const h =
        d?.['twttr.embed']?.method === 'twttr.private.resize'
          ? d['twttr.embed'].params?.[0]?.height
          : d?.type === 'MEASURE'
            ? d.details?.height
            : undefined;
      if (typeof h === 'number' && h > 50) setHeight(Math.ceil(h));
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, [resizes]);
  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      loading="lazy"
      style={height ? { height } : undefined}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
