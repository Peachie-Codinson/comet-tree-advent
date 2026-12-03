import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DAYS } from './config';
import { currentUnlocked, opensOn } from './date';
import { dayAt, nearest } from './geometry/carousel';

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
  /**
   * Loop mode: the camera holds at day 15's height while the tree turns, and browsing runs on past
   * the star back round to day 1, either way, without end. The target is then any position.
   */
  loop: boolean;

  move(target: number): void;
  requestOpen(day: number): void;
  /** A tap on an ornament: the centered one opens, any other comes to the center. */
  tapDay(day: number): void;
  beginOpen(day: number, rect: FlyRect): void;
  requestClose(): void;
  finishClose(): void;
  setPhase(phase: Phase): void;
  refreshDate(): void;
  setLoop(on: boolean): void;
}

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
      loop: false,

      move(target) {
        const { phase } = get();
        if (phase === 'browsing' || phase === 'dragging') set({ target, pendingOpen: null });
      },
      requestOpen(day) {
        const s = get();
        if (s.phase !== 'browsing' || day < 1 || day > DAYS) return;
        set({ target: nearest(s.target, day, s.loop), pendingOpen: day <= s.unlocked ? day : null });
      },
      tapDay(day) {
        const s = get();
        if (s.phase !== 'browsing') return;
        if (day === centeredDay(s.target, s.loop)) s.requestOpen(day);
        else s.move(nearest(s.target, day, s.loop));
      },
      beginOpen(day, rect) {
        if (get().phase !== 'browsing') return;
        set({ phase: 'opening', openDay: day, pendingOpen: null, closeQueued: false, flyRect: rect, target: nearest(get().target, day, get().loop) });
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
      setLoop(on) {
        const { loop, target } = get();
        if (on === loop) return;
        // Leaving the loop: come back to the same day on the plain tree, from wherever the laps got to.
        if (on) set({ loop: true });
        else set({ loop: false, target: target - (Math.round(target) - dayAt(target, true)) });
      },
      refreshDate() {
        const next = currentUnlocked();
        if (next !== get().unlocked) set({ unlocked: next });
      },
    }),
    {
      name: 'comet-tree',
      partialize: (s) => ({ opened: s.opened, lastArrival: s.lastArrival, loop: s.loop }),
    },
  ),
);

if (import.meta.env.DEV) (window as unknown as { advent: unknown }).advent = useStore;

export const centeredDay = (target: number, loop: boolean) => dayAt(target, loop);

export function describeDay(day: number, d: number, opened: number[]) {
  const name = day === DAYS ? 'Day 25, the star' : `Day ${day}`;
  if (day > d) return `${name}, locked, opens on ${opensOn(day)}`;
  return `${name}, unlocked${opened.includes(day) ? ', opened' : ''}`;
}
