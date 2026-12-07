import { useEffect, useRef, useState } from 'react';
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
  const hidden = useStore((s) => s.phase === 'intro' || isCardUp(s.phase) || s.view === 'drift' || s.heart);
  const locked = day > unlocked;
  const fresh = useStore((s) => day === s.unlocked && !s.opened.includes(day));
  const fav = useStore((s) => s.favs.includes(day));
  const [sliding, setSliding] = useState(false);
  const wait = useCountdown(locked && day === unlocked + 1 ? day : null);

  const arrived = useStore((s) => s.phase !== 'intro');
  useEffect(() => {
    if (arrived) preloadArt(day);
  }, [arrived, day]);

  return (
    <div className="open-bar" data-hidden={hidden || undefined} data-sliding={sliding || undefined}>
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
      <DayStrip here={day} onSliding={setSliding} />
    </div>
  );
}

/** Holding a dot this long, or sliding along the row, makes the row a slider. */
const HOLD_MS = 220;
const SLIDE_PX = 6;

/**
 * All 25 days as a row of dots under the Open button. A tap brings that day round by the shortest
 * turn. Holding (or sliding along) the row makes it a slider: the tree sweeps through the days in
 * order under the finger, and settles on a whole day when it lifts. Locked days are hollow, opened
 * ones dimmer, favourites gold, and the new day pulses. Screen readers have the day list instead.
 */
function DayStrip({ here, onSliding }: { here: number; onSliding(on: boolean): void }) {
  const unlocked = useStore((s) => s.unlocked);
  const opened = useStore((s) => s.opened);
  const favs = useStore((s) => s.favs);
  const row = useRef<HTMLDivElement>(null);
  const press = useRef<{ x0: number; id: number; sliding: boolean; timer: number } | null>(null);
  /** Where the finger is along the row while sliding, 0 to 1; null otherwise. */
  const [thumb, setThumb] = useState<number | null>(null);

  const along = (x: number) => {
    const r = row.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  };
  // The dots sit at the middles of 25 equal cells.
  const sAt = (x: number) => Math.min(DAYS, Math.max(1, along(x) * DAYS + 0.5));

  const slide = (x: number) => {
    setThumb(along(x));
    useStore.getState().slideTo(sAt(x));
  };
  const beginSlide = (x: number) => {
    const p = press.current;
    if (!p || p.sliding) return;
    const store = useStore.getState();
    if (store.phase !== 'browsing') return;
    p.sliding = true;
    clearTimeout(p.timer);
    store.setPhase('dragging');
    onSliding(true);
    slide(x);
  };
  const end = (x: number | null) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    const store = useStore.getState();
    if (p.sliding) {
      if (store.phase === 'dragging') {
        store.move(Math.round(store.target));
        store.setPhase('browsing');
      }
      setThumb(null);
      onSliding(false);
    } else if (x != null) store.goTo(Math.round(sAt(x)), true);
  };

  return (
    <div
      ref={row}
      className="day-strip"
      aria-hidden="true"
      data-own-input
      data-sliding={thumb != null || undefined}
      onPointerDown={(e) => {
        if (e.button !== 0 || press.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const x = e.clientX;
        press.current = { x0: x, id: e.pointerId, sliding: false, timer: window.setTimeout(() => beginSlide(x), HOLD_MS) };
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (!p || p.id !== e.pointerId) return;
        if (p.sliding) slide(e.clientX);
        else if (Math.abs(e.clientX - p.x0) > SLIDE_PX) beginSlide(e.clientX);
      }}
      onPointerUp={(e) => press.current?.id === e.pointerId && end(e.clientX)}
      onPointerCancel={(e) => press.current?.id === e.pointerId && end(null)}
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
      {thumb != null && (
        <span className="day-strip-label" style={{ left: `clamp(2.25rem, ${thumb * 100}%, calc(100% - 2.25rem))` }}>
          {here === DAYS ? 'The star' : `Day ${here}`}
        </span>
      )}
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
