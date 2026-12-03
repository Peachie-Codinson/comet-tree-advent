import { useEffect, useState } from 'react';
import { DAYS } from '../config';
import { preloadArt } from '../content';
import { opensOn } from '../date';
import { centeredDay, describeDay, isCardUp, useStore } from '../store';
import { enableTilt } from '../tilt';

export const OPEN_BUTTON_ID = 'open-day';

/** Opens the centered day. Tapping the centered ornament does the same. */
export function OpenBar() {
  const day = useStore((s) => centeredDay(s.target, s.loop));
  const unlocked = useStore((s) => s.unlocked);
  const hidden = useStore((s) => s.phase === 'intro' || isCardUp(s.phase));
  const locked = day > unlocked;

  const arrived = useStore((s) => s.phase !== 'intro');
  useEffect(() => {
    if (arrived) preloadArt(day);
  }, [arrived, day]);

  return (
    <div className="open-bar" data-hidden={hidden || undefined}>
      <p className="open-day" aria-hidden="true">
        {day === DAYS ? 'The star' : `Day ${day}`}
      </p>
      <button
        id={OPEN_BUTTON_ID}
        className="open-button"
        disabled={locked}
        onClick={() => {
          enableTilt();
          useStore.getState().requestOpen(day);
        }}
      >
        {locked ? `Opens on ${opensOn(day)}` : 'Open'}
        {!locked && <span className="sr-only"> day {day}</span>}
      </button>
    </div>
  );
}

/** Loop mode: the camera stays level at day 15 and browsing wraps round from the star to day 1. */
export function LoopToggle() {
  const loop = useStore((s) => s.loop);
  const hidden = useStore((s) => s.phase === 'intro' || isCardUp(s.phase));
  return (
    <button
      className="loop-toggle"
      data-hidden={hidden || undefined}
      aria-pressed={loop}
      title={loop ? 'Loop on: level view, wraps from the star to day 1' : 'Loop off'}
      onClick={() => useStore.getState().setLoop(!loop)}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path
          d="M17 2l3 3-3 3M20 5H8a5 5 0 0 0-5 5v1M7 22l-3-3 3-3M4 19h12a5 5 0 0 0 5-5v-1"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Loop
    </button>
  );
}

/** Every day as a button, for screen readers and the Tab key. A focused one becomes visible. */
export function DayList() {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened);
  return (
    <nav aria-label="All days">
      <ol className="day-list">
        {Array.from({ length: DAYS }, (_, i) => i + 1).map((day) => (
          <li key={day}>
            <button
              className="day-list-button"
              onClick={() => {
                enableTilt();
                useStore.getState().requestOpen(day);
              }}
            >
              {describeDay(day, unlocked, opened)}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Announces where the carousel has come to rest. */
export function Announcer() {
  const [text, setText] = useState('');
  const day = useStore((s) => centeredDay(s.target, s.loop));
  const ready = useStore((s) => s.settled && s.phase === 'browsing');
  const unlocked = useStore((s) => s.unlocked);
  useEffect(() => {
    if (ready) setText(`Day ${day} of ${DAYS}, ${day <= unlocked ? 'unlocked' : `locked, opens on ${opensOn(day)}`}`);
  }, [ready, day, unlocked]);
  return (
    <p className="sr-only" aria-live="polite">
      {text}
    </p>
  );
}

export function Credits() {
  return (
    <footer className="credits">
      Milky Way: <a href="https://svs.gsfc.nasa.gov/4851">NASA/Goddard Space Flight Center Scientific Visualization Studio</a>
      {' · '}
      Stars: <a href="https://github.com/ofrohn/d3-celestial">d3-celestial</a>
      {' · '}
      Tarot: Pamela Colman Smith, 1909
    </footer>
  );
}
