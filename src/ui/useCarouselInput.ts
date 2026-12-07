import { useDrag } from '@use-gesture/react';
import { useEffect, type MouseEvent } from 'react';
import { dragTarget, keepIndex, nearest, pxPerStep, releaseTarget, WHEEL_PX_PER_STEP } from '../geometry/carousel';
import { gesture } from '../gesture';
import { picker } from '../picker';
import { centeredDay, useStore } from '../store';
import { enableTilt } from '../tilt';

const WHEEL_IDLE_MS = 160;
/** How much of the zoom a pinch covers as the fingers close by their whole starting distance. */
const PINCH_GAIN = 1.6;
/** Trackpad pinch (ctrl+wheel) needs this much travel before it zooms. */
const ZOOM_WHEEL_PX = 24;

/** Drag, keyboard and wheel. They only ever change the target s*, and only while browsing. */
export function useCarouselInput() {
  const bind = useDrag(
    ({ first, last, active, movement: [mx], velocity: [vx], direction: [dx], memo, tap, cancel }) => {
      const store = useStore.getState();
      if (tap) return memo;
      // Two fingers make a pinch, not a drag: let go of the tree on a whole day.
      if (gesture.pinch != null) {
        if (store.phase === 'dragging') {
          store.move(Math.round(store.target));
          store.setPhase('browsing');
        }
        cancel();
        return undefined;
      }
      if (first) {
        if (store.phase !== 'browsing' || store.view === 'drift' || store.heart) {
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
    const day = store.phase === 'browsing' && store.view !== 'drift' && !store.heart ? picker.at?.(e.clientX, e.clientY) : null;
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
      const { phase, target, unlocked, loop, requestOpen, heart } = useStore.getState();
      if (phase !== 'browsing' || heart || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ownsInput(e)) return;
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
        case '-':
        case '_':
          useStore.getState().setZoomed(true);
          break;
        case '=':
        case '+':
          useStore.getState().setZoomed(false);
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
    let zoomBy = 0;
    function onWheel(e: WheelEvent) {
      const { phase, target, loop, view, heart } = useStore.getState();
      // The heart has the wheel to itself.
      if (phase !== 'browsing' || heart || ownsInput(e)) return;
      e.preventDefault();
      // A trackpad pinch arrives as ctrl+wheel: pinching in pulls back to the whole tree.
      if (e.ctrlKey) {
        if (view === 'drift') return;
        zoomBy += e.deltaY;
        if (Math.abs(zoomBy) > ZOOM_WHEEL_PX) {
          useStore.getState().setZoomed(zoomBy > 0);
          zoomBy = 0;
        }
        clearTimeout(idle);
        idle = window.setTimeout(() => (zoomBy = 0), WHEEL_IDLE_MS);
        return;
      }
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
      const { phase, target, unlocked, loop, view, heart } = useStore.getState();
      if (heart) return;
      const day = phase === 'browsing' && view !== 'drift' ? picker.at?.(e.clientX, e.clientY) : null;
      const clickable = day && (day !== centeredDay(target, loop) || day <= unlocked);
      stage.style.cursor = clickable ? 'pointer' : '';
    }

    // Two fingers on the tree: pinch in for the whole tree, out to come back to the day.
    let pinch: { d0: number; from: number } | null = null;
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    function onTouchStart(e: TouchEvent) {
      const store = useStore.getState();
      if (e.touches.length !== 2 || store.view === 'drift' || store.heart || !(e.target as Element).closest?.('.stage')) return;
      if (store.phase !== 'browsing' && store.phase !== 'dragging') return;
      // The first finger may have started a drag: put the tree back on a whole day.
      if (store.phase === 'dragging') {
        store.move(Math.round(store.target));
        store.setPhase('browsing');
      }
      pinch = { d0: Math.max(spread(e.touches), 1), from: store.zoomed ? 1 : 0 };
      gesture.pinch = pinch.from;
    }
    function onTouchMove(e: TouchEvent) {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const closed = 1 - spread(e.touches) / pinch.d0; // above 0 as the fingers come together
      gesture.pinch = Math.min(1, Math.max(0, pinch.from + closed * PINCH_GAIN));
    }
    function onTouchEnd(e: TouchEvent) {
      if (!pinch || e.touches.length >= 2) return;
      // A third of the way is enough to commit, either way.
      const at = gesture.pinch ?? pinch.from;
      useStore.getState().setZoomed(pinch.from ? at > 0.67 : at > 0.33);
      pinch = null;
      gesture.pinch = null;
    }

    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchmove', onTouchMove, { passive: false });
    addEventListener('touchend', onTouchEnd);
    addEventListener('touchcancel', onTouchEnd);
    addEventListener('pointermove', onHover);
    addEventListener('keydown', onKey);
    addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(idle);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchmove', onTouchMove);
      removeEventListener('touchend', onTouchEnd);
      removeEventListener('touchcancel', onTouchEnd);
      removeEventListener('pointermove', onHover);
      removeEventListener('keydown', onKey);
      removeEventListener('wheel', onWheel);
    };
  }, []);

  return () => ({ ...bind(), onClick });
}
