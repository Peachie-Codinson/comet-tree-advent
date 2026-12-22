import * as Dialog from '@radix-ui/react-dialog';
import { useDrag } from '@use-gesture/react';
import { animate, motion, useMotionValue, usePresence, useSpring, useTransform } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject, type TouchEvent } from 'react';
import { flushSync } from 'react-dom';
import cardBack from '../../content/card-back.webp';
import { CARD_ASPECT, DAYS, motionSpec } from '../config';
import { cardFor } from '../content';
import { prefersReducedMotion } from '../reducedMotion';
import { hs } from '../scene/heart/state';
import { hasSeenHeart, useStore } from '../store';
import { OPEN_BUTTON_ID } from './Controls';
import { EmbedsLive } from './Media';
import { Front, Message } from './Reader';

const SWIPE_CLOSE_PX = 120;
/** Phones and tablets say tap, everything else click. */
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;
const PERSPECTIVE = 'perspective(1600px)';
/** The card lifts a little as it turns over. */
const LIFT = 1.04;

/** The art's shape, the smaller of 78% of the height and 86% of the width. The star's card is larger. */
export function cardSize(day: number, vw: number, vh: number) {
  const [tall, wide] = day === DAYS ? [0.86, 0.94] : [0.78, 0.86];
  const h = Math.min(vh * tall, vw * wide * CARD_ASPECT);
  return { w: h / CARD_ASPECT, h };
}

/** The message is read on a card of the same size, scrolling inside it. */
const readingSize = cardSize;

function useViewport() {
  const [size, setSize] = useState({ vw: innerWidth, vh: innerHeight });
  useEffect(() => {
    const update = () => setSize({ vw: innerWidth, vh: innerHeight });
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, []);
  return size;
}

/**
 * Turns the reading panel about its vertical axis on the compositor (WAAPI), from `from`° to `to`°.
 * At ±90° it is edge-on, and scaled to the card's height so the swap with the card does not jump.
 */
function turnPanel(el: HTMLElement, from: number, to: number, cardScale: number, easing: string) {
  const at = (deg: number) => {
    const k = Math.abs(deg) / 90;
    return `${PERSPECTIVE} rotateY(${deg}deg) scale(${1 + (cardScale * LIFT - 1) * k})`;
  };
  const half = motionSpec.flipSeconds / 2;
  return el.animate([{ transform: at(from) }, { transform: at(to) }], { duration: half * 1000, easing, fill: 'forwards' })
    .finished;
}

/** Fly out showing the card back, turn over to the message, and fly back. */
export function Card({ day }: { day: number }) {
  const [present, safeToRemove] = usePresence();
  const phase = useStore((s) => s.phase);
  const { vw, vh } = useViewport();
  const size = cardSize(day, vw, vh);
  const reading = readingSize(day, vw, vh);
  /** The 3D card is gone and the panel is the card. */
  const [flat, setFlat] = useState(false);
  const flatRef = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const real = useStore((s) => s.heartTime);
  const seen = useStore(hasSeenHeart);
  const data = cardFor(day, real, seen);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const rotateZ = useMotionValue(0);
  const opacity = useMotionValue(1);

  const close = () => useStore.getState().requestClose();
  const goFlat = (on: boolean) => {
    flatRef.current = on;
    flushSync(() => setFlat(on));
  };

  // Where the card leaves from and returns to, relative to the screen's center.
  const ornament = () => {
    const r = useStore.getState().flyRect;
    return { x: r.x - innerWidth / 2, y: r.y - innerHeight / 2, scale: r.size / cardSize(day, innerWidth, innerHeight).h };
  };
  /** The card's height as a fraction of the panel's, for the edge-on hand-over. */
  const cardScale = () => cardSize(day, innerWidth, innerHeight).h / readingSize(day, innerWidth, innerHeight).h;

  useEffect(() => {
    let live = true;
    const controls: { stop(): void }[] = [];
    const run = (...list: ReturnType<typeof animate>[]) => {
      controls.push(...list);
      return Promise.all(list);
    };

    async function flyOut() {
      hs.landed = null;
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
      const wasFlat = flatRef.current;
      if (prefersReducedMotion()) {
        await run(animate(opacity, 0, { duration: 0.2 }), animate(scale, 0.92, { duration: 0.2 }));
      } else {
        if (wasFlat) {
          // The message turns away; the card's face turns in behind it and flies home.
          const el = panel.current!;
          el.getAnimations().forEach((a) => a.cancel());
          await turnPanel(el, 0, 90, cardScale(), 'cubic-bezier(0.5, 0, 0.9, 0.6)');
          if (!live) return;
          scale.set(LIFT);
          rotateY.set(270);
          goFlat(false);
        }
        const to = ornament();
        const T = motionSpec.flyBackSeconds;
        const inHeart = useStore.getState().heart;
        // Leaves already moving (the turn away hands over mid-spin), then slows to settle on its ornament or
        // pane rather than striking it at full speed.
        const spin = { duration: T, ease: [0.3, 0.25, 0.2, 1] } as const;
        const flights = [
          animate(x, to.x, spin),
          animate(y, to.y, spin),
          animate(scale, to.scale, spin),
          // From the front: half a turn and more, landing on the back. After reading: on round to the front.
          animate(rotateY, wasFlat ? 720 : 540, spin),
          animate(rotateZ, -8, spin),
        ];
        // As it lands it melts into its ornament. In the heart it melts away while still spinning, as its card
        // fades back in on the pane underneath (see CARD_FADE_IN in the heart's model).
        const melt = inHeart
          ? ({ duration: T * 0.6, delay: T * 0.3, ease: 'easeInOut' } as const)
          : ({ duration: T * 0.35, delay: T * 0.65, ease: 'easeInOut' } as const);
        flights.push(animate(opacity, 0, melt));
        if (inHeart) {
          const day = useStore.getState().openDay;
          const timer = setTimeout(() => (hs.landed = day), melt.delay * 1000);
          controls.push({ stop: () => clearTimeout(timer) });
        }
        await run(...flights);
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

  async function flip() {
    if (useStore.getState().phase !== 'front') return;
    useStore.getState().setPhase('flipping');
    tiltX.set(0);
    tiltY.set(0);
    if (prefersReducedMotion()) {
      await animate(opacity, 0, { duration: 0.15 });
      goFlat(true);
      await animate(opacity, 1, { duration: 0.2 });
    } else {
      // First half: the card turns edge-on. The panel is already laid out, hidden and edge-on behind it.
      const half = motionSpec.flipSeconds / 2;
      await Promise.all([
        animate(rotateY, 90, { duration: half, ease: [0.45, 0, 0.9, 0.55] }),
        animate(scale, LIFT, { duration: half, ease: 'easeOut' }),
      ]);
      // Second half: the message turns in from edge-on, on the compositor.
      const el = panel.current!;
      const turning = turnPanel(el, -90, 0, cardScale(), 'cubic-bezier(0.1, 0.45, 0.55, 1)');
      goFlat(true);
      await turning;
      // Leave no transform behind: WebKit breaks scrolling and iframes inside transformed elements.
      el.getAnimations().forEach((a) => a.cancel());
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

  // The message is built as soon as the card has landed, so turning it over costs nothing.
  const panelReady = phase !== 'opening';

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

          {panelReady && (
            <Panel
              ref={panel}
              day={day}
              width={reading.w}
              height={reading.h}
              opacity={opacity}
              shown={flat}
              onSwipe={close}
            />
          )}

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
                <div className="face cardback" aria-hidden="true">
                  <img className="art" src={cardBack} alt="" draggable={false} />
                </div>
              </motion.div>
              <span
                className="flip-hint"
                data-on={phase === 'front' || undefined}
                aria-hidden="true"
                style={{ top: `calc(50% + ${size.h / 2 + 14}px)` }}
              >
                <svg viewBox="0 0 24 24" width="15" height="15">
                  <path
                    d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {TOUCH ? 'Tap' : 'Click'} to turn over
              </span>
            </div>
          )}

          <FavButton day={day} />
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

/** A star to keep the day as a favourite, to come back to: it shows gold on the tree and the strip. */
function FavButton({ day }: { day: number }) {
  const fav = useStore((s) => s.favs.includes(day));
  return (
    <button
      className="fav-toggle"
      aria-pressed={fav}
      aria-label="Favourite"
      title={fav ? 'Favourite: tap to unstar' : 'Keep as a favourite'}
      onClick={() => useStore.getState().toggleFav(day)}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.1 6-.8z"
          fill={fav ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

interface PanelProps {
  ref: RefObject<HTMLDivElement | null>;
  day: number;
  width: number;
  height: number;
  opacity: ReturnType<typeof useMotionValue<number>>;
  /** Until the card turns over, the panel waits hidden: edge-on, inert and out of the accessibility tree. */
  shown: boolean;
  onSwipe(): void;
}

/**
 * The flat reading view. Once shown it carries no transforms at all: WebKit breaks scrolling and
 * places iframes wrongly inside 3D-transformed ancestors.
 */
function Panel({ ref, day, width, height, opacity, shown, onSwipe }: PanelProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ top: true, bottom: true });
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pull = useMotionValue(0);
  const pullUp = useTransform(pull, (v) => -v);
  // Parsed once: the panel re-renders on every phase change, and Markdown is the costly part.
  const real = useStore((s) => s.heartTime);
  const seen = useStore(hasSeenHeart);
  const message = useMemo(() => <Message day={cardFor(day, real, seen)} />, [day, real, seen]);

  const measure = () => {
    const el = scroller.current;
    if (!el) return;
    const top = el.scrollTop <= 1;
    const bottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    setEdge((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
  };
  useEffect(() => {
    const el = scroller.current!;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (shown) scroller.current!.focus({ preventScroll: true });
  }, [shown]);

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
      ref={ref}
      className="panel"
      data-waiting={!shown || undefined}
      inert={!shown}
      aria-hidden={!shown || undefined}
      style={{ width, height, opacity, top: pull, bottom: pullUp }}
      data-fade-top={!edge.top || undefined}
      data-fade-bottom={!edge.bottom || undefined}
      onTouchStart={start}
      onTouchMove={move}
      onTouchEnd={end}
      onTouchCancel={abort}
    >
      <div className="panel-scroll" ref={scroller} tabIndex={0} onScroll={measure}>
        <EmbedsLive value={shown}>{message}</EmbedsLive>
      </div>
    </motion.div>
  );
}
