import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { DAYS } from '../config';
import { preloadArt } from '../content';
import { formatWait, isLive, opensOn, unlocksAt } from '../date';
import { centeredDay, describeDay, isCardUp, useStore } from '../store';
import { enableTilt } from '../tilt';

export const OPEN_BUTTON_ID = 'open-day';

/** Opens the centered day. Tapping the centered ornament does the same. */
export function OpenBar() {
  const day = useStore((s) => centeredDay(s.target, s.loop));
  const unlocked = useStore((s) => s.unlocked);
  // Drift opens nothing: the bar steps aside and leaves the tree the whole screen.
  const hidden = useStore((s) => s.phase === 'intro' || isCardUp(s.phase) || s.view === 'drift');
  const locked = day > unlocked;
  const fresh = useStore((s) => day === s.unlocked && !s.opened.includes(day));
  const fav = useStore((s) => s.favs.includes(day));
  const wait = useCountdown(locked && day === unlocked + 1 ? day : null);

  const arrived = useStore((s) => s.phase !== 'intro');
  useEffect(() => {
    if (arrived) preloadArt(day);
  }, [arrived, day]);

  return (
    <div className="open-bar" data-hidden={hidden || undefined}>
      <p className="open-day" aria-hidden="true">
        {fav && <span className="open-fav">★ </span>}
        {day === DAYS ? 'The star' : `Day ${day}`}
        {fresh && <span className="open-new">New</span>}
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
        {locked ? (wait != null ? `Opens in ${wait}` : `Opens on ${opensOn(day)}`) : 'Open'}
        {!locked && <span className="sr-only"> day {day}</span>}
      </button>
      <DayStrip here={day} />
    </div>
  );
}

/**
 * All 25 days as a row of dots under the Open button: tap one to bring it round, or slide along the
 * row to scrub through them. Locked days are hollow, opened ones dimmer, favourites gold, and the
 * new day pulses. Screen readers have the day list instead, so the row is hidden from them.
 */
function DayStrip({ here }: { here: number }) {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened);
  const favs = useStore((s) => s.favs);
  const row = useRef<HTMLDivElement>(null);
  const last = useRef(0);

  const dayAtX = (x: number) => {
    const r = row.current!.getBoundingClientRect();
    return Math.min(DAYS, Math.max(1, Math.floor(((x - r.left) / r.width) * DAYS) + 1));
  };
  const pick = (e: PointerEvent) => {
    const day = dayAtX(e.clientX);
    if (day === last.current) return;
    last.current = day;
    useStore.getState().goTo(day);
  };

  return (
    <div
      ref={row}
      className="day-strip"
      aria-hidden="true"
      data-own-input
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = 0;
        pick(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
      }}
    >
      {Array.from({ length: DAYS }, (_, i) => i + 1).map((d) => (
        <span
          key={d}
          className="day-dot"
          data-here={d === here || undefined}
          data-locked={d > unlocked || undefined}
          data-opened={opened.includes(d) || undefined}
          data-new={(d === unlocked && !opened.includes(d)) || undefined}
          data-fav={favs.includes(d) || undefined}
          data-star={d === DAYS || undefined}
        />
      ))}
    </div>
  );
}

/**
 * The time left until a day unlocks, ticking each second, or null. Only the clock-driven calendar
 * counts down (not ?preview or ?day=N). At zero it asks the store to unlock the day straight away.
 */
function useCountdown(day: number | null) {
  const [now, setNow] = useState(() => Date.now());
  const at = day != null && isLive() ? unlocksAt(day) : null;
  useEffect(() => {
    if (at == null) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= at) useStore.getState().refreshDate();
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [at]);
  return at == null || at - now > 40 * 86400 * 1000 ? null : formatWait(at - now);
}

/** Every day as a button, for screen readers and the Tab key. A focused one becomes visible. */
export function DayList() {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened);
  const favs = useStore((s) => s.favs);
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
              {describeDay(day, unlocked, opened, favs)}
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
  const ready = useStore((s) => s.settled && s.phase === 'browsing' && s.view !== 'drift');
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
