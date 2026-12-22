import fm from 'front-matter';
import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import { accentFor, DAYS } from '../config';
import { artUrl, hasMedia, type Day } from '../content';
import { bodyProblems } from '../embeds';
import { parseDay } from '../schema';
import { Front, Message } from './Reader';

// The files as written, header and all. build/content-plugin.ts lets ?raw through untouched.
const raw = import.meta.glob<string>(['../../content/days/*.md', '../../content/TEMPLATE.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
});
const split = fm as unknown as (text: string) => { attributes: unknown; body: string };

/** "template", "1" to "26" (26: the star's real message), or "23_new" (day 23 after the heart). */
type Source = string;
const fileOf = (source: Source) =>
  source === 'template' ? 'content/TEMPLATE.md' : `content/days/${source.padStart(2, '0')}.md`;
const original = (source: Source) => raw[`../../${fileOf(source)}`] ?? '';
const draftKey = (source: Source) => `advent-draft:${source}`;

function loadDraft(source: Source) {
  try {
    return localStorage.getItem(draftKey(source)) ?? original(source);
  } catch {
    return original(source);
  }
}

/** The text as a day, or what the build would say about it. */
function render(text: string, source: Source): { day?: Day; problems: string[] } {
  const name = fileOf(source);
  try {
    const parsed = split(text);
    const file = parseDay(name, parsed.attributes, parsed.body);
    const problems = bodyProblems(file.body, hasMedia).map((p) => `${name}: ${p}`);
    const url = artUrl(file.art);
    if (!url) problems.unshift(`${name}: "art" points to content/${file.art}, which is not an image in content/art/`);
    const n = source === 'template' ? 0 : Math.min(DAYS, parseInt(source, 10)); // 26.md previews as the star
    return { day: { ...file, day: n, artUrl: url ?? '', color: accentFor(Math.max(1, n), file.accent) }, problems };
  } catch (e) {
    return { problems: [(e as Error).message.split('\n')[0]] };
  }
}

/** ?test: write a day's Markdown and see the card as it will look, live. */
export default function Editor({ onClose }: { onClose(): void }) {
  const [source, setSource] = useState<Source>('template');
  const [text, setText] = useState(() => loadDraft('template'));
  const [side, setSide] = useState<'back' | 'front'>('back');
  const [copied, setCopied] = useState(false);
  const pickId = useId();

  // Typing stays quick; the card catches up a moment later.
  const deferred = useDeferredValue(text);
  const { day, problems } = useMemo(() => render(deferred, source), [deferred, source]);
  // The last good render stays up while the header is half-typed.
  const [shown, setShown] = useState(day);
  if (day && day !== shown) setShown(day);
  const message = useMemo(() => shown && <Message day={shown} />, [shown]);

  const edited = text !== original(source);
  useEffect(() => {
    try {
      if (edited) localStorage.setItem(draftKey(source), text);
      else localStorage.removeItem(draftKey(source));
    } catch {
      // Drafts are a convenience; without storage the editor still works.
    }
  }, [text, source, edited]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (next: Source) => {
    setSource(next);
    setText(loadDraft(next));
    setShown(undefined);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-label="Message editor" data-own-input>
      <section className="editor-write">
        <header className="editor-bar">
          <label htmlFor={pickId}>File</label>
          <select id={pickId} value={source} onChange={(e) => pick(e.currentTarget.value)}>
            <option value="template">TEMPLATE.md</option>
            {Array.from({ length: DAYS + 1 }, (_, i) => (
              <option key={i} value={String(i + 1)}>
                days/{String(i + 1).padStart(2, '0')}.md{i === DAYS ? ' (the real day 25)' : ''}
              </option>
            ))}
            {original('23_new') && <option value="23_new">days/23_new.md (day 23 after the heart)</option>}
          </select>
          <button type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" disabled={!edited} onClick={() => setText(original(source))}>
            Reset
          </button>
          <button type="button" className="editor-close" onClick={onClose} aria-label="Close the editor">
            ✕
          </button>
        </header>
        <textarea
          className="editor-text"
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          spellCheck
          aria-label={`Markdown for ${fileOf(source)}`}
        />
        <p className="editor-note">
          {problems.length ? (
            <span className="editor-problems" role="status">
              {problems.join(' · ')}
            </span>
          ) : (
            <>
              Drafts stay in this browser only. To publish, paste into <code>{fileOf(source)}</code> and commit.
            </>
          )}
        </p>
      </section>

      <section className="editor-preview" aria-label="Preview">
        <div className="editor-sides" role="group" aria-label="Side of the card">
          <button type="button" aria-pressed={side === 'back'} onClick={() => setSide('back')}>
            Message
          </button>
          <button type="button" aria-pressed={side === 'front'} onClick={() => setSide('front')}>
            Picture
          </button>
        </div>
        <div className="editor-stage">
          {shown &&
            (side === 'back' ? (
              <div className="editor-card face back" tabIndex={0}>
                {message}
              </div>
            ) : (
              <div className="editor-card face front">
                <Front day={shown} />
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
