import { useEffect, useState } from 'react';
import { DAYS } from '../config';
import { daysOf, TIES } from '../heartstrings';
import { isCardUp, useStore } from '../store';

/** Phones and tablets pinch; everything else scrolls. */
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;
/** The hint waits for the camera to come in. */
const HINT_AFTER_MS = 2200;
const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/**
 * At the heart: a way back to the tree, a quiet button that opens and closes the heart (pinching or
 * scrolling does the same), and a line saying what to do next.
 */
export function HeartBar() {
  const heart = useStore((s) => s.heart);
  const shown = useStore((s) => s.heart && !isCardUp(s.phase));
  const open = useStore((s) => s.heartOpen);
  const focus = useStore((s) => s.heartFocus);
  const spin = useStore((s) => s.heartSpin);
  const topic = useStore((s) => s.heartTopic);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!heart) return;
    const timer = setTimeout(() => setReady(true), HINT_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setReady(false);
    };
  }, [heart]);

  const line =
    focus != null
      ? { title: `Day ${focus}`, small: `${TOUCH ? 'Tap' : 'Click'} again to open` }
      : spin
        ? { title: '', small: '' }
        : open
          ? { title: '', small: 'Choose a memory to revisit, or the light at the center' }
          : { title: '', small: TOUCH ? 'Pinch out to see everything' : 'Scroll up to see everything' };
  const store = useStore.getState;

  return (
    <div className="heart-bar" data-hidden={!shown || undefined} inert={!shown}>
      <button className="heart-back" onClick={() => store().leaveHeart()} aria-label="Back to the tree">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M12 3 6.5 11h3L5 17.5h14L14.5 11h3z M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span>Tree</span>
      </button>
      {topic && focus == null ? (
        // A heartstring's topic: its words, the one shown picked out, and the days that topic runs through.
        <p className="heart-line heart-topic" aria-live="polite" data-on={shown || undefined}>
          <strong>
            {TIES[topic.tie].words.map((w) => (
              <span key={w} data-on={w === topic.word || undefined}>
                {w}
              </span>
            ))}
          </strong>
          <span>Days {daysOf(topic.word)}</span>
        </p>
      ) : (
        <p className="heart-line" aria-live="polite" data-on={((ready && shown) || focus != null) && !!line.small || undefined}>
          {line.title && <strong>{line.title}</strong>}
          <span>{line.small}</span>
        </p>
      )}
      <div className="heart-tools" role="toolbar" aria-label="The heart" data-own-input>
        <button className="heart-tool" onClick={() => store().heartHome()} aria-label="Home: face the heart" title="Home">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M4 11.5 12 4.5l8 7M6.5 9.5V19.5h11V9.5" {...STROKE} />
          </svg>
        </button>
        <button
          className="heart-tool"
          aria-pressed={spin}
          onClick={() => store().setHeartSpin(!spin)}
          aria-label="Rotate: the heart turns slowly by itself"
          title={spin ? 'Stop rotating' : 'Rotate'}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" {...STROKE} />
            <path d="M19.5 4v4.5H15" {...STROKE} />
          </svg>
        </button>
        <button
          className="heart-tool"
          aria-pressed={open}
          aria-label={open ? 'Close the heart' : 'Open the heart: see everything'}
          title={open ? 'Close the heart' : 'See everything'}
          onClick={() => store().setHeartOpen(!open)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            {open ? (
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            ) : (
              <path d="M10.6 19.2C8 17.3 4 13.9 4 10a4 4 0 0 1 6.6-3l.9 3-1.5 2.5 1.6 2.5zM13.4 19.2C16 17.3 20 13.9 20 10a4 4 0 0 0-6.6-3l-.9 3 1.5 2.5-1.6 2.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            )}
          </svg>
        </button>
      </div>
      <span className="sr-only">{`The heart: ${DAYS - 1} panes of glass, one for each day. Arrow keys turn to a day, Enter opens it, Escape goes back to the tree.`}</span>
    </div>
  );
}
