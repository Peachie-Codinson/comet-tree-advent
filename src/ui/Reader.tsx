import type { CSSProperties } from 'react';
import LiteYouTubeEmbed from 'react-lite-youtube-embed';
import 'react-lite-youtube-embed/dist/LiteYouTubeEmbed.css';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Day } from '../content';

const components: Components = {
  // The title owns the top heading.
  h1: ({ node: _, ...props }) => <h2 {...props} />,
  a: ({ node: _, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
};

/** Title, body, then the video. */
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
      <span className="day-number" aria-hidden="true">
        {day.day}
      </span>
    </>
  );
}
