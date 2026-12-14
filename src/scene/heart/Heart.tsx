import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Euler, HalfFloatType, PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, type Texture, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARD_ASPECT, DAYS } from '../../config';
import { prefersReducedMotion } from '../../reducedMotion';
import { isCardUp, useStore, type FlyRect } from '../../store';
import { tuning } from '../../tuning';
import { anchor, AV, buildHeart, LIFT, R, SPREAD, type Pane } from './model';
import { heartView, hs, leanOf, starAt, SWAP } from './state';

/** Seconds to open or close. */
const OPEN_S = 0.75;
/** Seconds for the camera to come in from the tree, or go back out. */
const ZOOM_S = 1.9;
/** Rotate: seconds for one whole turn, like the tree in drift, after a moment to settle at home. */
const TURN_S = 40;
const TURN_SETTLE_S = 1.2;
/** The slight look down onto the heart at home. */
const TILT = 0.12;
/** How far above the star the heart's center sits, in heart radii: its point rests on the star. */
const RISE = 0.85;
/** How much of the screen's shorter half the heart fills: closed, open, and a focused pane. */
const HALF_CLOSED = 1.3;
const HALF_OPEN = 2.15;
/** A focused pane's card fills this much of the screen's height, or width if that is narrower. */
const FOCUS_FILL = 0.72;
/** A pinch across its whole starting spread covers this much of the open. */
const PINCH_GAIN = 1.6;
/** Wheel travel that opens, closes or leaves, and the pause after one before the next. */
const WHEEL_PX = 40;
const WHEEL_REST_MS = 450;
/** A trackpad's momentum keeps the wheel turning: the next step waits for a pause this long in it. */
const WHEEL_GAP_MS = 220;
const HOLD_STILL_PX = 6;
/** How near the pointer must pass to a heartstring to pick it, in CSS pixels. */
const STRING_PICK_PX = 9;
/** The light at the center can be picked this far from it: in heart units, and at least this many CSS pixels. */
const NODE_PICK_R = 0.13;
const NODE_PICK_PX = 26;
/** A string with several words shows each for this long, in turn. */
const WORD_S = 1.8;

/** Opening and closing start and land gently. */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const tmp = new Vector3();
const turnFrom = new Quaternion();
/** The heart's first pose: the sky is as on the tree while the heart faces this way. */
const HOME = new Quaternion().setFromEuler(new Euler(TILT, 0, 0));
const HOME_INV = HOME.clone().invert();

/** The heart on the star, where the camera comes in on December 25. Mounted the first time it is entered. */
export default function Heart() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);

  const model = useMemo(() => {
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    return buildHeart(env);
  }, [gl]);
  useEffect(() => () => model.dispose(), [model]);

  // Warmed up ahead of the first look (the heart is mounted early, out of sight), so neither the way in nor
  // the first opening stops to get ready: the card pictures fetched and handed to the GPU one at a time when
  // the page is idle; every shader compiled off the main thread; then the heart drawn once closed and once
  // open, off screen, because the browser finishes a shader only when it is first drawn with.
  useEffect(() => {
    let alive = true;
    const idle = (fn: () => void) =>
      'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1000 }) : setTimeout(fn, 50);
    const uploads: Texture[] = [];
    const next = () => {
      const t = uploads.shift();
      if (!alive || !t) return;
      gl.initTexture(t);
      if (uploads.length) idle(next);
    };
    for (const card of model.loadCards())
      card.then((t) => {
        if (uploads.push(t) === 1) idle(next);
      }, () => {});

    // Drawn as the bloom draws the scene: off screen, in linear color.
    const target = new WebGLRenderTarget(64, 64, { type: HalfFloatType });
    /** Shows the whole heart, closed (0) or open (1), or puts it back as it was (null). */
    const parts = [model.root, ...model.panes.map((p) => p.cardMesh)];
    let was: boolean[] = [];
    const pose = (open: number | null) => {
      if (open != null) was = parts.map((o) => o.visible);
      parts.forEach((o, i) => (o.visible = open != null || was[i]));
      for (const p of model.panes) p.mesh.material.userData.u.uLift.value = open ?? 0;
      model.layout(open ?? 0);
    };
    const offscreen = (fn: () => void) => {
      const was = gl.getRenderTarget();
      gl.setRenderTarget(target);
      fn();
      gl.setRenderTarget(was);
    };
    const rehearse = (open: number) => () => {
      if (!alive) return;
      const eye = new PerspectiveCamera(camera.fov, 1, 0.1, 100);
      const at = model.root.getWorldPosition(new Vector3());
      eye.position.copy(at).add(new Vector3(0, 0, 6));
      eye.lookAt(at);
      pose(open);
      offscreen(() => gl.render(scene, eye));
      pose(null);
      if (open === 0) idle(rehearse(1));
      else target.dispose();
    };
    // compile sees only what is visible: all of it, for the moment of the call.
    pose(1);
    let ready: Promise<unknown> = Promise.resolve();
    offscreen(() => (ready = gl.compileAsync(scene, camera)));
    pose(null);
    ready.catch(() => {}).then(() => idle(rehearse(0)));
    return () => {
      alive = false;
      target.dispose();
    };
  }, [gl, camera, scene, model]);

  // The heart's turn and framing. Kept here, not in hs: only the heart moves them.
  const m = useMemo(
    () => ({
      q: new Quaternion().setFromEuler(new Euler(TILT, 0, 0)),
      target: null as Quaternion | null,
      spin: new Vector3(),
      coast: null as Vector3 | null,
      /** Rotate: how far round, and how long since it began. */
      yaw: 0,
      spinT: 0,
      spinning: false,
      homeAt: 0,
      shift: new Vector3(),
      shiftTo: new Vector3(),
      dist: 0,
      focus: null as number | null,
      /** The heartstring under the mouse, and the one clicked or tapped, which stays lit until let go. */
      hover: null as number | null,
      pin: null as number | null,
      /** A string just let go by clicking it: it stays dark under the mouse until the mouse leaves it. */
      muted: null as number | null,
      /** The string whose topic is shown (the hovered one, else the pinned one), and since when. */
      shown: null as number | null,
      shownAt: 0,
    }),
    [],
  );

  /** How far to move the heart to bring a pane's middle to the center of the screen; z is how near it stands. */
  const shiftFor = (p: Pane, rot: Quaternion, open: number) => {
    const c = p.c.clone().add(p.out.clone().multiplyScalar(open * SPREAD * R)).sub(AV).applyQuaternion(rot);
    return new Vector3(-c.x, -c.y, c.z + LIFT);
  };

  // Pick and place, for taps and for the card's flight.
  useEffect(() => {
    const ray = new Raycaster();
    const w = new Vector3();
    /** The nearest glass under a point, if any. */
    const glassAt = (x: number, y: number) => {
      ray.setFromCamera(new Vector2((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1), camera);
      return ray.intersectObjects(model.panes.map((p) => p.mesh))[0];
    };
    /**
     * The light at the center is under a point when the point is within a generous circle round it on screen
     * (never smaller than NODE_PICK_PX) and no glass is in front of it there. It then wins over the strings,
     * which all pass close by it.
     */
    const nodeAt = (x: number, y: number, glass: number) => {
      model.node.getWorldPosition(w);
      const depth = w.distanceTo(camera.position);
      if (glass < depth) return false;
      const px = size.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const r = Math.max(NODE_PICK_PX, (NODE_PICK_R * model.root.scale.x * px) / Math.max(depth, 0.1));
      w.project(camera);
      return Math.hypot((w.x * 0.5 + 0.5) * size.width - x, (-w.y * 0.5 + 0.5) * size.height - y) <= r;
    };
    hs.pick = (x, y) => {
      if (heartView() < 0.95) return null;
      const glass = glassAt(x, y);
      if (nodeAt(x, y, glass?.distance ?? Infinity)) return 'node';
      return glass ? (glass.object.userData.day as number) : null;
    };
    // A string is too thin to hit with a ray: it is found by how near it passes on screen, and only counts
    // where it is nearer than the glass there, and not over the light.
    hs.pickString = (x, y) => {
      if (heartView() < 0.95) return null;
      const glass = glassAt(x, y)?.distance ?? Infinity;
      if (nodeAt(x, y, glass)) return null;
      const toPx = (p: Vector3) => {
        w.copy(p).applyMatrix4(model.body.matrixWorld);
        const depth = w.distanceTo(camera.position);
        w.project(camera);
        return [(w.x * 0.5 + 0.5) * size.width, (-w.y * 0.5 + 0.5) * size.height, depth];
      };
      let best: number | null = null;
      let near = STRING_PICK_PX;
      model.strings.forEach((st, i) => {
        let [ax, ay, ad] = toPx(st.pts[0]);
        for (let j = 1; j < st.pts.length; j++) {
          const [bx, by, bd] = toPx(st.pts[j]);
          const dx = bx - ax;
          const dy = by - ay;
          const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
          if (d < near && ad + (bd - ad) * t < glass) {
            near = d;
            best = i;
          }
          [ax, ay, ad] = [bx, by, bd];
        }
      });
      return best;
    };
    hs.rectOf = (day): FlyRect => {
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const px = size.height / (2 * tan);
      let world: Vector3;
      let h: number;
      if (day === DAYS) {
        world = model.node.getWorldPosition(new Vector3());
        h = 0.3;
      } else {
        const p = model.byDay(day);
        world = p.g.localToWorld(p.cardAt.clone());
        h = p.cardH;
      }
      const depth = camera.position.z - world.z;
      const scale = model.root.scale.x;
      world.project(camera);
      return { x: (world.x * 0.5 + 0.5) * size.width, y: (-world.y * 0.5 + 0.5) * size.height, size: (h * scale * px) / Math.max(depth, 0.1) };
    };
    return () => {
      hs.pick = null;
      hs.pickString = null;
      hs.rectOf = null;
    };
  }, [camera, size, model]);

  // The card flies home to its pane, wherever the heart has been turned.
  useEffect(
    () =>
      useStore.subscribe((now, before) => {
        if (now.heart && now.phase === 'closing' && before.phase !== 'closing' && now.openDay && hs.rectOf) {
          useStore.setState({ flyRect: hs.rectOf(now.openDay) });
        }
      }),
    [],
  );

  // Coming in: always at home, closed, facing you, with Virgo behind. Going out: let go of everything.
  useEffect(() => {
    const begin = () => {
      m.q.copy(HOME);
      m.target = null;
      m.coast = null;
      hs.open = 0;
    };
    if (useStore.getState().heart) begin();
    return useStore.subscribe((now, before) => {
      if (now.heart && !before.heart) begin();
      if (!now.heart && before.heart) hs.pinch = null;
    });
  }, [m]);

  // Taps, drags, pinches, the wheel and keys, while the heart is in front.
  useEffect(() => {
    const store = () => useStore.getState();
    const active = () => store().heart && store().phase === 'browsing' && heartView() > 0.9;
    /** Rotating, the heart can't be touched, as in the tree's drift: only opened, closed, or stopped. */
    const touchable = () => active() && !store().heartSpin;
    const onStage = (e: Event) => !!(e.target as Element).closest?.('.stage');

    let press: { id: number; x: number; y: number; lx: number; ly: number; lt: number; moved: boolean } | null = null;
    function down(e: PointerEvent) {
      if (!touchable() || !onStage(e) || e.button !== 0 || press || hs.pinch != null) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: false };
      m.spin.set(0, 0, 0);
      m.coast = null;
    }
    function move(e: PointerEvent) {
      if (!press) {
        // With a mouse, the cursor says what can be clicked.
        if (e.pointerType === 'mouse' && !e.buttons && onStage(e)) {
          const stage = (e.target as Element).closest<HTMLElement>('.stage')!;
          // A heartstring under the mouse shows its topic for as long as the mouse stays on it.
          const str = touchable() && store().heartFocus == null ? (hs.pickString?.(e.clientX, e.clientY) ?? null) : null;
          if (str !== m.muted) m.muted = null;
          m.hover = str === m.muted ? null : str;
          stage.style.cursor = touchable() && (str != null || hs.pick?.(e.clientX, e.clientY)) ? 'pointer' : '';
        } else if (e.pointerType === 'mouse') m.hover = null;
        return;
      }
      if (e.pointerId !== press.id || hs.pinch != null) return;
      const dx = e.clientX - press.lx;
      const dy = e.clientY - press.ly;
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < HOLD_STILL_PX) return;
      if (!press.moved) {
        press.moved = true;
        hs.dragging = true;
        store().focusHeart(null);
        m.target = null;
      }
      const k = 0.0085;
      if (dx || dy) m.q.premultiply(new Quaternion().setFromAxisAngle(new Vector3(dy, dx, 0).normalize(), Math.hypot(dx, dy) * k));
      const now = performance.now();
      const dt = Math.max(1, now - press.lt) / 1000;
      m.spin.lerp(new Vector3(dy * k, dx * k, 0).divideScalar(dt), 0.5);
      press.lx = e.clientX;
      press.ly = e.clientY;
      press.lt = now;
    }
    function up(e: PointerEvent) {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      hs.dragging = false;
      if (p.moved) {
        // The heart keeps the spin it was given and slows to a stop, then turns by itself again.
        if (hs.pinch == null) m.coast = m.spin.clone().clampLength(0, 9);
        m.spin.set(0, 0, 0);
        return;
      }
      if (!touchable()) return;
      // A click on a heartstring keeps its topic lit; clicking it again, or anything else, or nothing, lets it go.
      const str = store().heartFocus == null ? (hs.pickString?.(e.clientX, e.clientY) ?? null) : null;
      if (str != null) {
        m.pin = m.pin === str ? null : str;
        // Let go, it goes dark at once, though the mouse is still on it, until the mouse leaves it. (A finger
        // has no hover at all: a tapped string shows only while it is pinned.)
        if (m.pin == null || e.pointerType !== 'mouse') {
          m.hover = null;
          m.muted = e.pointerType === 'mouse' ? str : null;
        }
        return;
      }
      m.pin = null;
      tap(hs.pick?.(e.clientX, e.clientY) ?? null);
    }
    function cancel() {
      press = null;
      hs.dragging = false;
    }

    /** A pane: the first tap turns it to the front, the next opens its card, open or closed. */
    function tap(hit: number | 'node' | null) {
      const s = store();
      if (hit === 'node') s.openCard(DAYS, hs.rectOf!(DAYS));
      else if (hit == null) s.focusHeart(null);
      else if (s.heartFocus === hit) s.openCard(hit, hs.rectOf!(hit));
      else s.focusHeart(hit);
    }

    // Two fingers: spread them to open the heart, pinch them to close it, and pinch a closed heart to go back
    // out to the tree.
    let pinch: { d0: number; from: number } | null = null;
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    function touchStart(e: TouchEvent) {
      if (e.touches.length !== 2 || !active() || !onStage(e)) return;
      press = null;
      hs.dragging = false;
      m.coast = null;
      const from = store().heartOpen ? 1 : 0;
      pinch = { d0: Math.max(spread(e.touches), 1), from };
      hs.pinch = from;
    }
    function touchMove(e: TouchEvent) {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const grown = spread(e.touches) / pinch.d0 - 1; // above 0 as the fingers spread
      hs.pinch = Math.min(1, Math.max(-1, pinch.from + grown * PINCH_GAIN));
    }
    function touchEnd(e: TouchEvent) {
      if (!pinch || e.touches.length >= 2) return;
      const at = hs.pinch ?? pinch.from;
      const s = store();
      // A third of the way is enough to commit, either way.
      if (at < -0.33 && !pinch.from) s.leaveHeart();
      else s.setHeartOpen(pinch.from ? at > 0.67 : at > 0.33);
      // Pick up from where the fingers left it.
      hs.open = Math.min(1, Math.max(0, at));
      pinch = null;
      hs.pinch = null;
    }

    // The wheel, and a trackpad's pinch (ctrl+wheel): in opens, out closes, and out again goes back to the tree.
    let wheel = 0;
    let rest = 0;
    let idle = 0;
    function onWheel(e: WheelEvent) {
      if (!store().heart || store().phase !== 'browsing') return;
      if ((e.target as Element).closest?.('[data-own-input]')) return;
      e.preventDefault();
      if (!active()) return;
      if (performance.now() < rest) {
        rest = Math.max(rest, performance.now() + WHEEL_GAP_MS);
        return;
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      wheel += e.deltaY * unit * (e.ctrlKey ? 2 : 1);
      clearTimeout(idle);
      idle = window.setTimeout(() => (wheel = 0), 200);
      if (Math.abs(wheel) < WHEEL_PX) return;
      const s = store();
      if (wheel < 0) s.setHeartOpen(true);
      else if (s.heartFocus != null) s.focusHeart(null);
      else if (s.heartOpen) s.setHeartOpen(false);
      else s.leaveHeart();
      wheel = 0;
      rest = performance.now() + WHEEL_REST_MS;
    }

    function onKey(e: KeyboardEvent) {
      const s = store();
      if (!s.heart || s.phase !== 'browsing' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element).closest?.('input, textarea, select, [contenteditable], [data-own-input]')) return;
      const at = s.heartFocus;
      switch (e.key) {
        case 'Escape':
          if (at != null) s.focusHeart(null);
          else s.leaveHeart();
          break;
        case '+':
        case '=':
          s.setHeartOpen(true);
          break;
        case '-':
        case '_':
          if (s.heartOpen) s.setHeartOpen(false);
          else s.leaveHeart();
          break;
        case 'ArrowRight':
        case 'ArrowDown':
          s.focusHeart(at == null ? 1 : (at % (DAYS - 1)) + 1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          s.focusHeart(at == null ? DAYS - 1 : ((at + DAYS - 3) % (DAYS - 1)) + 1);
          break;
        case 'Enter':
        case ' ':
          if ((e.target as Element).closest?.('button, a')) return;
          if (at != null) s.openCard(at, hs.rectOf!(at));
          else if (s.heartOpen) s.openCard(DAYS, hs.rectOf!(DAYS));
          else return;
          break;
        default:
          return;
      }
      e.preventDefault();
    }

    addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel);
    addEventListener('touchstart', touchStart, { passive: true });
    addEventListener('touchmove', touchMove, { passive: false });
    addEventListener('touchend', touchEnd);
    addEventListener('touchcancel', touchEnd);
    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('keydown', onKey);
    return () => {
      clearTimeout(idle);
      removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel);
      removeEventListener('touchstart', touchStart);
      removeEventListener('touchmove', touchMove);
      removeEventListener('touchend', touchEnd);
      removeEventListener('touchcancel', touchEnd);
      removeEventListener('wheel', onWheel);
      removeEventListener('keydown', onKey);
    };
  }, [m]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useStore.getState();
    const reduced = prefersReducedMotion();
    const cardUp = isCardUp(s.phase);
    const k = 1 - Math.exp(-dt * 6);
    // Turns glide a little slower than the camera, so a focus reads as one calm move.
    const kTurn = 1 - Math.exp(-dt * 4.5);

    // In and out: the camera comes in as the heart grows out of the star.
    const goal = s.heart ? 1 : 0;
    if (reduced) hs.h = goal;
    else hs.h += Math.sign(goal - hs.h) * Math.min(Math.abs(goal - hs.h), dt / ZOOM_S);
    const e = heartView();
    // The heart comes in under the star's flare, as the tree fades.
    model.root.visible = e > SWAP - 0.1;
    if (!model.root.visible) return;

    // Opening: every pane floats out together, or follows the fingers.
    const openTo = s.heartOpen ? 1 : 0;
    if (hs.pinch != null) hs.open = Math.min(1, Math.max(0, hs.pinch));
    else if (reduced) hs.open = openTo;
    else hs.open += Math.sign(openTo - hs.open) * Math.min(Math.abs(openTo - hs.open), dt / OPEN_S);
    const open = easeInOut(hs.open);
    model.layout(open);

    // Open, every pane lifts and shows its card; otherwise only the focused one.
    const showAll = hs.pinch != null ? hs.pinch > 0.3 : s.heartOpen;
    for (const p of model.panes) {
      const want = showAll || s.heartFocus === p.day ? 1 : 0;
      if (want !== p.liftTo) model.setLift(p, want);
    }

    // Home: back to facing you, from wherever it was turned.
    if (s.heartHomeAt !== m.homeAt) {
      m.homeAt = s.heartHomeAt;
      m.target = HOME.clone();
      m.coast = null;
    }

    // Focus: turn the pane square to the camera, its card upright, and come in close.
    if (s.heartFocus !== m.focus) {
      m.focus = s.heartFocus;
      if (m.focus != null) {
        const p = model.byDay(m.focus);
        m.target = anchor(p.n, p.cardUp);
        m.coast = null;
      } else if (m.target && !m.target.equals(HOME)) m.target = null;
    }
    let near = 0;
    if (m.focus != null && m.target) {
      m.shiftTo.copy(shiftFor(model.byDay(m.focus), m.target, open));
      near = m.shiftTo.z;
      m.shiftTo.z = 0;
    } else m.shiftTo.set(0, 0, 0);

    // Rotate: home first, then round and round, slowly, as the tree turns in drift.
    if (s.heartSpin !== m.spinning) {
      m.spinning = s.heartSpin;
      m.yaw = 0;
      m.spinT = 0;
      m.coast = null;
      // Stopping leaves the heart where it is (or on its way home, if Home stopped it).
      if (m.spinning) m.target = null;
      else if (!m.target) m.target = m.q.clone();
    }

    // Turning: rotating; to a focused pane or home; coasting after a drag; otherwise still.
    if (m.spinning) {
      if (!cardUp && !reduced) {
        m.spinT += dt;
        const ramp = Math.min(1, Math.max(0, (m.spinT - TURN_SETTLE_S) / 1.5));
        m.yaw -= ((2 * Math.PI) / TURN_S) * ramp * dt;
      }
      m.q.slerp(new Quaternion().setFromEuler(new Euler(TILT, m.yaw, 0, 'YXZ')), 1 - Math.exp(-dt * 3));
    } else if (m.target) m.q.slerp(m.target, kTurn);
    else if (m.coast && !hs.dragging) {
      const a = m.coast.length() * dt;
      if (a > 1e-5) m.q.premultiply(new Quaternion().setFromAxisAngle(m.coast.clone().normalize(), a));
      m.coast.multiplyScalar(Math.exp(-dt * 2.2));
      if (m.coast.length() < 0.02) m.coast = null;
    }
    m.shift.lerp(m.shiftTo, k);

    // Place the heart on the star, growing as the camera comes in.
    // On the star, wherever the tree's lean has brought it.
    const [, starY, starZ] = starAt(tuning().helix.H, leanOf(e));
    const center = starY + RISE * R * e;
    const grow = 0.04 + 0.96 * e;
    model.root.position.set(0, center, starZ);
    model.root.scale.setScalar(grow);
    model.root.quaternion.identity();
    // The heart turns about its node.
    model.spin.quaternion.copy(m.q);
    model.spin.position.copy(m.shift);
    // The sky turns with the heart, so the heart stays put against the stars.
    turnFrom.copy(m.q).multiply(HOME_INV);
    hs.turn = [turnFrom.x, turnFrom.y, turnFrom.z, turnFrom.w];
    // The card that is out is gone from its pane until it comes back and lands.
    const away = s.phase !== 'browsing' && hs.landed !== s.openDay ? s.openDay : null;
    // The shown heartstring's topic (hovered, else pinned): one of its words at a time, each for WORD_S, round
    // and round. A focused pane, Rotate or leaving lets go of both.
    if (m.focus != null || s.heartSpin || !s.heart) m.hover = m.pin = null;
    const shown = m.hover ?? m.pin;
    if (shown !== m.shown) {
      m.shown = shown;
      m.shownAt = performance.now();
    }
    let topic: { tie: number; word: string } | null = null;
    if (shown != null) {
      const { words } = model.strings[shown];
      topic = { tie: shown, word: words[Math.floor((performance.now() - m.shownAt) / 1000 / WORD_S) % words.length] };
    }
    s.setHeartTopic(topic);
    model.tick(dt, state.clock.elapsedTime, open, m.focus, away, topic?.word ?? null);

    // The camera: from wherever the tree left it, in to frame the heart.
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const aspect = size.width / size.height;
    let distTo: number;
    if (m.focus != null) {
      const h = model.byDay(m.focus).cardH / 1.2; // the card's trimmed size: about what shows
      distTo = near + Math.max(h / (2 * FOCUS_FILL * tan), h / CARD_ASPECT / (2 * FOCUS_FILL * tan * aspect));
    } else distTo = ((HALF_CLOSED + (HALF_OPEN - HALF_CLOSED) * open) * R) / Math.min(tan, tan * aspect);
    m.dist = m.dist ? m.dist + (distTo - m.dist) * k : distTo;
    tmp.set(0, center, starZ + m.dist);
    camera.position.lerp(tmp, e);
    camera.rotation.set(camera.rotation.x * (1 - e), 0, 0);
  });

  return <primitive object={model.root} />;
}
