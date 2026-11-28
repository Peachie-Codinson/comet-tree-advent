import * as Dialog from '@radix-ui/react-dialog';
import { useDrag } from '@use-gesture/react';
import { animate, motion, useMotionValue, usePresence, useSpring, useTransform } from 'motion/react';
import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react';
import { flushSync } from 'react-dom';
import { CARD_ASPECT, DAYS, motionSpec } from '../config';
import { getDay } from '../content';
import { prefersReducedMotion } from '../reducedMotion';
import { useStore } from '../store';
import { OPEN_BUTTON_ID } from './Controls';
import { Front, Message } from './Reader';

const SWIPE_CLOSE_PX = 120;
const PHONE_MAX = 600;

/** The art's shape, the smaller of 78% of the height and 86% of the width. The star's card is larger. */
export function cardSize(day: number, vw: number, vh: number) {
  const [tall, wide] = day === DAYS ? [0.86, 0.94] : [0.78, 0.86];
  const h = Math.min(vh * tall, vw * wide * CARD_ASPECT);
  return { w: h / CARD_ASPECT, h };
}

const readingSize = (day: number, vw: number, vh: number) =>
  vw < PHONE_MAX ? { w: vw * 0.94, h: vh * 0.88 } : cardSize(day, vw, vh);

function useViewport() {
  const [size, setSize] = useState({ vw: innerWidth, vh: innerHeight });
  useEffect(() => {
    const update = () => setSize({ vw: innerWidth, vh: innerHeight });
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, []);
  return size;
}

/** Fly out, flip, flatten into a reading view, and fly back. */
export function Card({ day }: { day: number }) {
  const [present, safeToRemove] = usePresence();
  const phase = useStore((s) => s.phase);
  const { vw, vh } = useViewport();
  const size = cardSize(day, vw, vh);
  const [flat, setFlat] = useState(false);
  const data = getDay(day);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const rotateZ = useMotionValue(0);
  const opacity = useMotionValue(1);
  const panelW = useMotionValue(size.w);
  const panelH = useMotionValue(size.h);

  const close = () => useStore.getState().requestClose();

  // Where the card leaves from and returns to, relative to the screen's center.
  const ornament = () => {
    const r = useStore.getState().flyRect;
    return { x: r.x - innerWidth / 2, y: r.y - innerHeight / 2, scale: r.size / cardSize(day, innerWidth, innerHeight).h };
  };

  useEffect(() => {
    let live = true;
    const controls: { stop(): void }[] = [];
    const run = (...list: ReturnType<typeof animate>[]) => {
      controls.push(...list);
      return Promise.all(list);
    };

    async function flyOut() {
      if (prefersReducedMotion()) {
        opacity.set(0);
        scale.set(0.92);
        await run(animate(opacity, 1, { duration: 0.25 }), animate(scale, 1, { duration: 0.25 }));
      } else {
        const from = ornament();
        x.set(from.x);
        y.set(from.y);
        scale.set(from.scale);
        rotateY.set(-540);
        rotateZ.set(-8);
        const spring = motionSpec.flyOut;
        await run(
          animate(x, 0, { ...spring, restDelta: 0.5, restSpeed: 8 }),
          animate(y, 0, { ...spring, restDelta: 0.5, restSpeed: 8 }),
          animate(scale, 1, { ...spring, restDelta: 0.002, restSpeed: 0.02 }),
          animate(rotateY, 0, { ...spring, restDelta: 0.5, restSpeed: 8 }),
          animate(rotateZ, 0, { ...spring, restDelta: 0.2, restSpeed: 2 }),
        );
      }
      if (live && useStore.getState().phase === 'opening') useStore.getState().setPhase('front');
    }

    async function flyBack() {
      const wasFlat = rotateY.get() > 90;
      if (prefersReducedMotion()) {
        await run(animate(opacity, 0, { duration: 0.2 }), animate(scale, 0.92, { duration: 0.2 }));
      } else {
        if (wasFlat) {
          const back = cardSize(day, innerWidth, innerHeight);
          const shrink = { duration: motionSpec.shrinkSeconds, ease: 'easeInOut' } as const;
          if (Math.abs(panelW.get() - back.w) > 1 || Math.abs(panelH.get() - back.h) > 1) {
            await run(animate(panelW, back.w, shrink), animate(panelH, back.h, shrink));
          }
          if (!live) return;
          flushSync(() => setFlat(false));
        }
        const to = ornament();
        const spin = { duration: motionSpec.flyBackSeconds, ease: [0.5, 0, 0.75, 0.6] } as const;
        await run(
          animate(x, to.x, spin),
          animate(y, to.y, spin),
          animate(scale, to.scale, spin),
          animate(rotateY, (wasFlat ? 180 : 0) + 540, spin),
          animate(rotateZ, -8, spin),
        );
      }
      if (!live) return;
      useStore.getState().finishClose();
      safeToRemove?.();
    }

    if (present) flyOut();
    else flyBack();
    return () => {
      live = false;
      for (const c of controls) c.stop();
    };
    // Motion values are stable; this runs once on the way in and once on the way out.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [present]);

  // The reading view follows rotation and resizing.
  useEffect(() => {
    if (!flat || phase !== 'reading') return;
    const to = readingSize(day, vw, vh);
    panelW.set(to.w);
    panelH.set(to.h);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [vw, vh]);

  async function flip() {
    if (useStore.getState().phase !== 'front') return;
    useStore.getState().setPhase('flipping');
    tiltX.set(0);
    tiltY.set(0);
    panelW.set(size.w);
    panelH.set(size.h);
    const to = readingSize(day, innerWidth, innerHeight);
    if (prefersReducedMotion()) {
      await animate(opacity, 0, { duration: 0.15 });
      rotateY.set(180);
      panelW.set(to.w);
      panelH.set(to.h);
      flushSync(() => setFlat(true));
      await animate(opacity, 1, { duration: 0.2 });
    } else {
      await Promise.all([
        animate(rotateY, 180, { duration: motionSpec.flipSeconds, ease: 'easeInOut' }),
        animate(scale, [1, 1.06, 1], { duration: motionSpec.flipSeconds, ease: 'easeInOut' }),
      ]);
      flushSync(() => setFlat(true));
      const widen = { duration: 0.28, ease: 'easeOut' } as const;
      await Promise.all([animate(panelW, to.w, widen), animate(panelH, to.h, widen)]);
    }
    if (useStore.getState().phase === 'flipping') useStore.getState().setPhase('reading');
  }

  // The front follows a downward swipe, and lets go at 120 px.
  const bindSwipe = useDrag(
    ({ last, movement: [, my], tap, cancel }) => {
      if (tap) return;
      if (useStore.getState().phase !== 'front') return cancel();
      if (!last) y.set(Math.max(0, my));
      else if (my > SWIPE_CLOSE_PX) close();
      else animate(y, 0, { type: 'spring', stiffness: 300, damping: 30 });
    },
    { axis: 'y', filterTaps: true, tapsThreshold: 8, pointer: { keys: false } },
  );

  // On hover devices the front leans a few degrees toward the pointer.
  const tiltX = useSpring(0, { stiffness: 200, damping: 22 });
  const tiltY = useSpring(0, { stiffness: 200, damping: 22 });
  const turn = useTransform(() => rotateY.get() + tiltY.get());
  function lean(e: PointerEvent) {
    if (phase !== 'front' || prefersReducedMotion() || !matchMedia('(hover: hover)').matches) return;
    tiltY.set(((e.clientX - vw / 2) / size.w) * 12);
    tiltX.set(((vh / 2 - e.clientY) / size.h) * 10);
  }

  return (
    <Dialog.Root open={present} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal forceMount>
        <Dialog.Content
          forceMount
          className="card-layer"
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            close();
          }}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById(OPEN_BUTTON_ID)?.focus({ preventScroll: true });
          }}
        >
          <Dialog.Title className="sr-only">{day === DAYS ? 'Day 25, the star' : `Day ${day}`}</Dialog.Title>
          <div className="backdrop" data-on={present || undefined} onClick={close} />

          {!flat && (
            <div className="card-stage" onPointerMove={lean}>
              <motion.div
                className="card"
                {...(bindSwipe() as object)}
                style={{ width: size.w, height: size.h, x, y, scale, rotateZ, rotateY: turn, rotateX: tiltX, opacity }}
              >
                <button
                  className="face front"
                  onClick={flip}
                  aria-label={`${data.artAlt}. Turn the card over to read the message.`}
                  aria-disabled={phase !== 'front'}
                >
                  <Front day={data} />
                </button>
                <div className="face back" inert>
                  <Message day={data} still />
                </div>
              </motion.div>
            </div>
          )}

          {flat && <Panel day={day} width={panelW} height={panelH} opacity={opacity} onSwipe={close} />}

          <button className="close" onClick={close} aria-label="Close">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface PanelProps {
  day: number;
  width: ReturnType<typeof useMotionValue<number>>;
  height: ReturnType<typeof useMotionValue<number>>;
  opacity: ReturnType<typeof useMotionValue<number>>;
  onSwipe(): void;
}

/**
 * The flat reading view. It carries no transforms at all: WebKit breaks scrolling and
 * places iframes wrongly inside 3D-transformed ancestors.
 */
function Panel({ day, width, height, opacity, onSwipe }: PanelProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ top: true, bottom: true });
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pull = useMotionValue(0);
  const pullUp = useTransform(pull, (v) => -v);

  const measure = () => {
    const el = scroller.current;
    if (!el) return;
    const top = el.scrollTop <= 1;
    const bottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    setEdge((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
  };
  useEffect(() => {
    const el = scroller.current!;
    el.focus({ preventScroll: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);

  // A swipe down counts only when it starts with the text scrolled to the top.
  const start = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = e.touches.length === 1 && scroller.current!.scrollTop <= 0 ? { x: t.clientX, y: t.clientY } : null;
  };
  const move = (e: TouchEvent) => {
    if (!touch.current) return;
    if (e.touches.length > 1 || scroller.current!.scrollTop > 0) {
      touch.current = null;
      pull.set(0);
      return;
    }
    const dy = e.touches[0].clientY - touch.current.y;
    const dx = Math.abs(e.touches[0].clientX - touch.current.x);
    pull.set(dy > dx ? Math.max(0, dy) : 0);
  };
  const end = () => {
    if (!touch.current) return;
    touch.current = null;
    if (pull.get() > SWIPE_CLOSE_PX) onSwipe();
    animate(pull, 0, { duration: 0.18 });
  };
  const abort = () => {
    touch.current = null;
    animate(pull, 0, { duration: 0.18 });
  };

  return (
    <motion.div
      className="panel"
      style={{ width, height, opacity, top: pull, bottom: pullUp }}
      data-fade-top={!edge.top || undefined}
      data-fade-bottom={!edge.bottom || undefined}
      onTouchStart={start}
      onTouchMove={move}
      onTouchEnd={end}
      onTouchCancel={abort}
    >
      <div className="panel-scroll" ref={scroller} tabIndex={0} onScroll={measure}>
        <Message day={getDay(day)} />
      </div>
    </motion.div>
  );
}
