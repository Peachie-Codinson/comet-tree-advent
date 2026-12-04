import { useDrag } from '@use-gesture/react';
import { useEffect, type MouseEvent } from 'react';
import { dragTarget, keepIndex, nearest, pxPerStep, releaseTarget, WHEEL_PX_PER_STEP } from '../geometry/carousel';
import { picker } from '../picker';
import { centeredDay, useStore } from '../store';
import { enableTilt } from '../tilt';

const WHEEL_IDLE_MS = 160;

/** Drag, keyboard and wheel. They only ever change the target s*, and only while browsing. */
export function useCarouselInput() {
  const bind = useDrag(
    ({ first, last, active, movement: [mx], velocity: [vx], direction: [dx], memo, tap, cancel }) => {
      const store = useStore.getState();
      if (tap) return memo;
      if (first) {
        if (store.phase !== 'browsing' || store.view === 'drift') {
          cancel();
          return undefined;
        }
        store.setPhase('dragging');
        memo = store.target;
      }
      if (memo === undefined || useStore.getState().phase !== 'dragging') return memo;
      const step = pxPerStep(innerWidth);
      const s = dragTarget(memo, mx, step, store.loop);
      if (active && !last) store.move(s);
      else {
        store.move(releaseTarget(s, (-vx * dx * 1000) / step, store.loop));
        store.setPhase('browsing');
      }
      return memo;
    },
    { axis: 'x', filterTaps: true, tapsThreshold: 8, pointer: { keys: false } },
  );

  // A tap is an ordinary click: filterTaps swallows the click that follows a drag.
  function onClick(e: MouseEvent) {
    const store = useStore.getState();
    const day = store.phase === 'browsing' && store.view !== 'drift' ? picker.at?.(e.clientX, e.clientY) : null;
    if (!day) return;
    if (day === centeredDay(store.target, store.loop) && day <= store.unlocked) enableTilt();
    store.tapDay(day);
  }

  useEffect(() => {
    const go = (day: number) => useStore.getState().move(day);
    /** Text fields, and overlays such as the ?test editor, keep their own keys and scrolling. */
    const ownsInput = (e: Event) =>
      !!(e.target as Element).closest?.('input, textarea, select, [contenteditable], [data-own-input]');

    function onKey(e: KeyboardEvent) {
      const { phase, target, unlocked, loop, requestOpen } = useStore.getState();
      if (phase !== 'browsing' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ownsInput(e)) return;
      const here = centeredDay(target, loop);
      // In loop mode the steps count from the position itself, which runs on past 25.
      const at = loop ? Math.round(target) : here;
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          go(keepIndex(at + 1, loop));
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          go(keepIndex(at - 1, loop));
          break;
        case 'Home':
          go(nearest(target, 1, loop));
          break;
        case 'End':
          go(nearest(target, Math.max(1, unlocked), loop));
          break;
        case 'Enter':
        case ' ':
          // A focused button or link answers for itself.
          if ((e.target as Element).closest?.('button, a, input, select, textarea')) return;
          if (here <= unlocked) requestOpen(here);
          break;
        default:
          return;
      }
      e.preventDefault();
    }

    let idle = 0;
    function onWheel(e: WheelEvent) {
      const { phase, target, loop } = useStore.getState();
      if (phase !== 'browsing' || ownsInput(e)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      // Scrolling up climbs the tree, like the up arrow. Sideways follows the right arrow.
      const px = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY) * unit;
      go(keepIndex(target + px / WHEEL_PX_PER_STEP, loop));
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        // Already whole: something else (Open, a key) took over, so leave its request alone.
        const { target: now, loop: looping } = useStore.getState();
        if (!Number.isInteger(now)) go(looping ? Math.round(now) : centeredDay(now, false));
      }, WHEEL_IDLE_MS);
    }

    // With a mouse, the cursor says which ornaments can be clicked.
    function onHover(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      const stage = (e.target as Element).closest?.<HTMLElement>('.stage');
      if (!stage) return;
      const { phase, target, unlocked, loop, view } = useStore.getState();
      const day = phase === 'browsing' && view !== 'drift' ? picker.at?.(e.clientX, e.clientY) : null;
      const clickable = day && (day !== centeredDay(target, loop) || day <= unlocked);
      stage.style.cursor = clickable ? 'pointer' : '';
    }

    addEventListener('pointermove', onHover);
    addEventListener('keydown', onKey);
    addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(idle);
      removeEventListener('pointermove', onHover);
      removeEventListener('keydown', onKey);
      removeEventListener('wheel', onWheel);
    };
  }, []);

  return () => ({ ...bind(), onClick });
}
