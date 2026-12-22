import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DAYS } from './config';
import { currentUnlocked, opensOn } from './date';
import { dayAt, nearest } from './geometry/carousel';

/**
 * How the tree is viewed, from the switch in the corner:
 * - follow: the camera rides up and down the tree with the days (the default);
 * - lock: the camera holds level at day 15 and browsing loops round from the star to day 1;
 * - drift: the whole tree fills the screen and turns slowly by itself, like a comet passing.
 *   Nothing can be opened in drift.
 */
export type View = 'follow' | 'lock' | 'drift';
export const VIEWS: View[] = ['drift', 'lock', 'follow'];

export type Phase = 'intro' | 'browsing' | 'dragging' | 'opening' | 'front' | 'flipping' | 'reading' | 'closing';

/** An ornament's place on screen, in CSS pixels. */
export interface FlyRect {
  x: number;
  y: number;
  size: number;
}

interface State {
  /** s*: where the carousel is headed. The displayed s lives in scene/runtime.ts. */
  target: number;
  phase: Phase;
  unlocked: number;
  openDay: number | null;
  /** Day to open as soon as the carousel has settled on it. */
  pendingOpen: number | null;
  /** A close asked for mid-animation (browser back). Honored at the next resting phase. */
  closeQueued: boolean;
  /** Whether the displayed s has caught up with the target. */
  settled: boolean;
  flyRect: FlyRect;
  opened: number[];
  /** Last day count whose arrival was watched on this device. */
  lastArrival: number;
  view: View;
  /**
   * Loop mode, in lock and drift: browsing runs on past the star back round to day 1, either way,
   * without end. The target is then any position.
   */
  loop: boolean;
  /**
   * A tapped or linked day in lock, or a day tapped on the strip in any view, comes round by the
   * shortest turn of the tree, whichever way, instead of winding through every day between. Drags,
   * keys, the wheel and the strip's slider turn day by day.
   */
  shortTurn: boolean;
  /** Favourite days, starred on the card to come back to. */
  favs: number[];
  /** Pinched out (or ctrl+wheel): the whole tree in view, as in drift, but still and browsable. */
  zoomed: boolean;
  /**
   * In at the heart: the star, opened on December 25, is a heart of 24 glass panes, one per day.
   * The tree stays where it was, behind and below.
   */
  heart: boolean;
  /** The heart opened, every pane floated out with its day's card showing. */
  heartOpen: boolean;
  /** The pane turned to the front, its card showing through clear glass. Tapped again, it opens. */
  heartFocus: number | null;
  /** Rotate, at the heart: home, then turning slowly by itself. Nothing on it can be touched meanwhile. */
  heartSpin: boolean;
  /** Bumped by the Home button: the heart turns back to face you. */
  heartHomeAt: number;
  /**
   * A heartstring under the pointer (or tapped): which string (an index into TIES in heartstrings.ts) and the
   * one of its words being shown. A string with several words shows each in turn.
   */
  heartTopic: { tie: number; word: string } | null;
  /** The 3D scene is up, so the star can open into the heart. Without it, the star opens its card. */
  canHeart: boolean;
  /** The real December 25 has come where the viewer is (see heartTime.ts), not just the phone's date. */
  heartTime: boolean;

  move(target: number): void;
  requestOpen(day: number): void;
  /** A tap on an ornament: the centered one opens, any other comes to the center. */
  tapDay(day: number): void;
  /** Bring a day to the front without opening it: the day strip, and taps on a zoomed-out tree. */
  goTo(day: number, short?: boolean): void;
  /**
   * The strip's slider: day position s (fractional, 1 to 25) on the lap the tree is on, so sliding
   * sweeps through the days in order. Ends with a whole day, when the finger lifts.
   */
  slideTo(s: number): void;
  toggleFav(day: number): void;
  setZoomed(zoomed: boolean): void;
  enterHeart(): void;
  leaveHeart(): void;
  setHeartOpen(open: boolean): void;
  focusHeart(day: number | null): void;
  setHeartSpin(on: boolean): void;
  heartHome(): void;
  setHeartTopic(topic: { tie: number; word: string } | null): void;
  /** Open a day's card from the heart, flying out of its pane. */
  openCard(day: number, rect: FlyRect): void;
  beginOpen(day: number, rect: FlyRect): void;
  requestClose(): void;
  finishClose(): void;
  setPhase(phase: Phase): void;
  refreshDate(): void;
  setView(view: View): void;
}

/** The reader has been to the heart: they are in it now, or have opened the light at its center. */
export const hasSeenHeart = (s: { heart: boolean; opened: number[] }) => s.heart || s.opened.includes(DAYS);

export const isCardUp = (p: Phase) => p !== 'intro' && p !== 'browsing' && p !== 'dragging';

const unlocked = currentUnlocked();

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      target: Math.max(1, unlocked),
      phase: 'intro',
      unlocked,
      openDay: null,
      pendingOpen: null,
      closeQueued: false,
      settled: false,
      flyRect: { x: 0, y: 0, size: 20 },
      opened: [],
      lastArrival: 0,
      view: 'follow',
      loop: false,
      shortTurn: false,
      favs: [],
      zoomed: false,
      heart: false,
      heartOpen: false,
      heartFocus: null,
      heartSpin: false,
      heartHomeAt: 0,
      heartTopic: null,
      canHeart: false,
      heartTime: false,

      move(target) {
        const { phase, view } = get();
        if (view === 'drift' || get().heart) return; // the tree turns by itself, or the heart is in front
        if (phase === 'browsing' || phase === 'dragging') set({ target, pendingOpen: null, shortTurn: false });
      },
      requestOpen(day) {
        const s = get();
        if (s.phase !== 'browsing' || s.view === 'drift' || s.heart || day < 1 || day > DAYS) return;
        set({ target: nearest(s.target, day, s.loop), pendingOpen: day <= s.unlocked ? day : null, shortTurn: s.view === 'lock' });
      },
      tapDay(day) {
        const s = get();
        if (s.phase !== 'browsing' || s.view === 'drift' || s.heart) return;
        // On the zoomed-out tree a tap picks a day and comes back in to it.
        if (s.zoomed) {
          set({ zoomed: false });
          s.goTo(day);
        } else if (day === centeredDay(s.target, s.loop)) s.requestOpen(day);
        else s.goTo(day);
      },
      goTo(day, short = get().view === 'lock') {
        const s = get();
        if (s.phase !== 'browsing' || s.view === 'drift' || s.heart || day < 1 || day > DAYS) return;
        set({ target: nearest(s.target, day, s.loop), pendingOpen: null, shortTurn: short });
      },
      slideTo(at) {
        const s = get();
        if ((s.phase !== 'browsing' && s.phase !== 'dragging') || s.view === 'drift' || s.heart) return;
        const lap = s.loop ? Math.round(s.target) - dayAt(s.target, true) : 0;
        set({ target: lap + Math.min(DAYS, Math.max(1, at)), pendingOpen: null, shortTurn: false });
      },
      toggleFav(day) {
        const { favs } = get();
        set({ favs: favs.includes(day) ? favs.filter((d) => d !== day) : [...favs, day].sort((a, b) => a - b) });
      },
      setZoomed(zoomed) {
        if (zoomed !== get().zoomed) set({ zoomed });
      },
      enterHeart() {
        const s = get();
        if (s.heart || !s.canHeart || !s.heartTime || s.unlocked < DAYS || s.view === 'drift') return;
        set({ heart: true, heartOpen: false, heartFocus: null, heartSpin: false, pendingOpen: null, zoomed: false });
      },
      leaveHeart() {
        if (get().heart) set({ heart: false, heartOpen: false, heartFocus: null, heartSpin: false, heartTopic: null });
      },
      setHeartOpen(open) {
        if (get().heart && open !== get().heartOpen) set({ heartOpen: open, heartFocus: null });
      },
      focusHeart(day) {
        if (get().heart && !get().heartSpin && day !== get().heartFocus) set({ heartFocus: day, heartTopic: null });
      },
      setHeartSpin(on) {
        if (get().heart && on !== get().heartSpin) set({ heartSpin: on, heartFocus: null, heartTopic: null });
      },
      heartHome() {
        if (get().heart) set({ heartSpin: false, heartFocus: null, heartHomeAt: get().heartHomeAt + 1 });
      },
      setHeartTopic(topic) {
        const was = get().heartTopic;
        if (topic?.tie !== was?.tie || topic?.word !== was?.word) set({ heartTopic: topic });
      },
      openCard(day, rect) {
        const s = get();
        if (!s.heart || s.heartSpin || s.phase !== 'browsing' || day > s.unlocked) return;
        set({ phase: 'opening', openDay: day, closeQueued: false, flyRect: rect });
      },
      beginOpen(day, rect) {
        if (get().phase !== 'browsing' || get().view === 'drift') return;
        // The star opens into the heart instead of a card, on the real day.
        if (day === DAYS && get().canHeart && get().heartTime) {
          set({ pendingOpen: null });
          get().enterHeart();
          return;
        }
        const s = get();
        const target = nearest(s.target, day, s.loop);
        set({ phase: 'opening', openDay: day, pendingOpen: null, closeQueued: false, flyRect: rect, target, shortTurn: s.shortTurn || (s.view === 'lock' && target !== s.target) });
      },
      requestClose() {
        const { phase } = get();
        if (phase === 'front' || phase === 'reading') set({ phase: 'closing', closeQueued: false });
        else if (phase === 'opening' || phase === 'flipping') set({ closeQueued: true });
      },
      finishClose() {
        if (get().phase === 'closing') set({ phase: 'browsing', openDay: null });
      },
      setPhase(phase) {
        const { openDay, opened } = get();
        if (phase === 'front' && openDay && !opened.includes(openDay)) set({ opened: [...opened, openDay] });
        set({ phase });
        if (get().closeQueued) get().requestClose();
      },
      setView(view) {
        const before = get().view;
        if (view === before) return;
        // Drift turns back through the days: it comes to rest on the next one to reach the front,
        // carrying on the way it was going (round from day 1 to 25 if need be).
        if (before === 'drift') set({ target: Math.floor(get().target) });
        set({ shortTurn: false });
        if (view === 'drift') set({ pendingOpen: null });
        const target = get().target;
        // Leaving the loop: come back to the same day on the plain tree, from wherever the laps got to.
        if (view === 'follow') set({ view, loop: false, target: target - (Math.round(target) - dayAt(target, true)) });
        else set({ view, loop: true });
      },
      refreshDate() {
        const s = get();
        const next = currentUnlocked();
        if (next === s.unlocked) return;
        set({ unlocked: next });
        // Midnight with the page open: whoever was waiting on the latest day is carried on to the new one.
        if (next > s.unlocked && s.phase === 'browsing' && !s.heart && centeredDay(s.target, s.loop) === Math.max(1, s.unlocked)) s.goTo(next);
      },
    }),
    {
      name: 'comet-tree',
      partialize: (s) => ({ opened: s.opened, lastArrival: s.lastArrival, view: s.view, favs: s.favs }),
      // The view is remembered; a device that had the earlier on/off Loop switch on comes back locked.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<State> & { loop?: boolean };
        const view: View = s.view && VIEWS.includes(s.view) ? s.view : s.loop ? 'lock' : 'follow';
        const favs = Array.isArray(s.favs) ? s.favs.filter((d) => Number.isInteger(d) && d >= 1 && d <= DAYS) : [];
        return { ...current, opened: s.opened ?? current.opened, lastArrival: s.lastArrival ?? current.lastArrival, view, loop: view !== 'follow', favs };
      },
    },
  ),
);

if (import.meta.env.DEV) (window as unknown as { advent: unknown }).advent = useStore;

export const centeredDay = (target: number, loop: boolean) => dayAt(target, loop);

/**
 * Keepsake: every day unlocked and every card opened, the letter included. The calendar has nothing left to
 * reveal, so it opens straight into the heart.
 */
export const isKeepsake = (s: { unlocked: number; opened: number[] }) =>
  s.unlocked >= DAYS && Array.from({ length: DAYS }, (_, i) => i + 1).every((d) => s.opened.includes(d));

export function describeDay(day: number, d: number, opened: number[], favs: number[] = []) {
  const name = day === DAYS ? 'Day 25, the star' : `Day ${day}`;
  if (day > d) return `${name}, locked, opens on ${opensOn(day)}`;
  return `${name}, unlocked${opened.includes(day) ? ', opened' : day === d ? ', new' : ''}${favs.includes(day) ? ', favourite' : ''}`;
}
