import type { CSSProperties } from 'react';
import LiteYouTubeEmbed from 'react-lite-youtube-embed';
import 'react-lite-youtube-embed/dist/LiteYouTubeEmbed.css';
import Markdown, { type Components, type ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Day } from '../content';
import { embedFor } from '../embeds';
import { EmbedBlock, Media } from './Media';

type Node = NonNullable<ExtraProps['node']>;
type Child = Node['children'][number];

const textOf = (n: Child): string =>
  n.type === 'text' ? n.value : n.type === 'element' ? n.children.map(textOf).join('') : '';

/** The one element in a paragraph, ignoring blank text around it. */
function lone(node: Node | undefined) {
  const kids = node?.children.filter((c) => !(c.type === 'text' && !c.value.trim())) ?? [];
  return kids.length === 1 && kids[0].type === 'element' ? kids[0] : undefined;
}

const components: Components = {
  // The title owns the top heading.
  h1: ({ node: _, ...props }) => <h2 {...props} />,
  a: ({ node: _, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
  // Inline, inside a sentence. On a line of their own, images become figures (see p).
  img: ({ src, alt, title }) => <Media src={String(src ?? '')} alt={alt ?? ''} title={title} />,
  p({ node, children, ...props }) {
    const only = lone(node);
    if (only?.tagName === 'img') {
      const { src, alt, title } = only.properties;
      return <Media src={String(src ?? '')} alt={String(alt ?? '')} title={title ? String(title) : undefined} block />;
    }
    // A bare link on its own line, such as https://x.com/user/status/123, becomes the post itself.
    if (only?.tagName === 'a') {
      const href = String(only.properties.href ?? '');
      const embed = textOf(only).trim() === href ? embedFor(href) : undefined;
      if (embed) return <EmbedBlock embed={embed} href={href} />;
    }
    return <p {...props}>{children}</p>;
  },
};

/** Title, body, then the video from the header's `youtube` field. */
export function Message({ day }: { day: Day }) {
  return (
    <article className="message" style={{ '--accent': day.color } as CSSProperties}>
      <h1>{day.title}</h1>
      <Markdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {day.body}
      </Markdown>
      {day.youtube && (
        <div className="video">
          <LiteYouTubeEmbed
            id={day.youtube}
            title={`Video for ${day.title}`}
            params={day.youtubeStart ? `start=${day.youtubeStart}` : ''}
            poster="hqdefault"
            webp
          />
        </div>
      )}
    </article>
  );
}

/** The card's art side. */
export function Front({ day, eager = true }: { day: Day; eager?: boolean }) {
  return (
    <>
      <img className="art" src={day.artUrl} alt={day.artAlt} draggable={false} loading={eager ? 'eager' : 'lazy'} />
      {day.day > 0 && (
        <span className="day-number" aria-hidden="true">
          {day.day}
        </span>
      )}
    </>
  );
}
