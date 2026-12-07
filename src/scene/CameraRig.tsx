import { useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';
import { useEffect } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { DAYS, motionSpec } from '../config';
import { LOOP_DAY, wrapPos } from '../geometry/carousel';
import { heightAt, litHeight, loopRotationFor, nearestTurn, ornamentBoost, ornamentDiameter, pointAt, radiusAt, rotationFor, stepAngle, stepHeight, tOf, verticalTan } from '../geometry/helix';
import { gesture } from '../gesture';
import { picker } from '../picker';
import { prefersReducedMotion } from '../reducedMotion';
import { isCardUp, useStore, type FlyRect } from '../store';
import { tuning } from '../tuning';
import { modelForDay } from './ornamentShapes';
import { focusOf, rt } from './runtime';

const v = new Vector3();
const w = new Vector3();
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const FADE_MS = 130;

/** Runs first each frame: the carousel spring, the lit height, the arrival shot and the camera. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    picker.at = (x, y) => pick(x, y, camera, size);
    return () => {
      picker.at = null;
    };
  }, [camera, size]);

  // A long jump takes longer than one step, so the tree sweeps round instead of blurring.
  useEffect(
    () =>
      useStore.subscribe((now, before) => {
        if (now.target !== before.target) rt.jump = Math.abs(now.target - rt.s);
      }),
    [],
  );

  // Leaving loop mode moves the target back by whole laps: the shown position goes with it, unturned.
  useEffect(
    () =>
      useStore.subscribe((now, before) => {
        if (before.loop && !now.loop) rt.s += now.target - before.target;
        // The turn is worked out afresh from where the tree stands, so it carries on unbroken.
        if (before.loop !== now.loop) rt.screw = false;
      }),
    [],
  );

  // Keep the fly-back destination current: resizing while a card is up moves the ornament.
  useEffect(
    () =>
      useStore.subscribe((now, before) => {
        if (now.phase === 'closing' && before.phase !== 'closing' && now.openDay && !now.heart) {
          useStore.setState({ flyRect: project(now.openDay, camera, size) });
        }
      }),
    [camera, size],
  );

  useEffect(() => {
    let timer = 0;
    // Reduced motion: dip the canvas, jump, and come back, instead of sweeping the tree round.
    const stop = useStore.subscribe((now, before) => {
      if (now.target === before.target || now.phase === 'dragging' || !prefersReducedMotion()) return;
      if (Math.abs(now.target - rt.s) < 0.05) return;
      canvas.style.transition = `opacity ${FADE_MS}ms linear`;
      canvas.style.opacity = '0';
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        rt.s = useStore.getState().target;
        canvas.style.opacity = '1';
      }, FADE_MS);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [canvas]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = useStore.getState();
    const { helix, camera: cam, carousel } = tuning();
    const reduced = prefersReducedMotion();

    if (!reduced) rt.time += dt;
    const drifting = store.view === 'drift';
    const turnOf = (s: number) => (store.loop ? loopRotationFor(helix, s) : rotationFor(helix, s));
    // A tapped day (in lock, or from the day strip): the focus moves straight to it, the tree turns
    // the shortest way, and the camera glides to its height.
    const short = store.shortTurn && !drifting;
    if (short && (!rt.turning || rt.turnFor !== store.target)) {
      if (!rt.turning) rt.hs = rt.s + rt.hOff;
      rt.sFrom = rt.fade < 0.5 ? rt.sFrom : rt.s;
      rt.turnFrom = rt.phi;
      rt.turnTo = nearestTurn(turnOf(store.target), rt.phi);
      rt.turnFor = store.target;
      rt.turning = true;
      rt.fade = Math.abs(rt.turnTo - rt.turnFrom) < 1e-4 ? 1 : 0;
      rt.jump = Math.max(Math.abs(rt.turnTo - rt.turnFrom) / stepAngle(helix), store.loop ? 0 : Math.abs(store.target - rt.s) * 0.5);
      rt.s = store.target;
      rt.teleport = true;
    }
    if (!short) rt.turning = false;
    const slow = 1 + Math.min(1.8, Math.max(0, rt.jump - 1) * 0.2);
    if (drifting) {
      // The tree turns by itself at an even speed, back through the days so the tail trails behind
      // the comet as it runs, and the target follows it round.
      if (!reduced && store.phase === 'browsing') {
        const turnRate = (2 * Math.PI) / cam.driftTurnSeconds;
        const perStep = Math.abs(loopRotationFor(helix, rt.s) - loopRotationFor(helix, rt.s - 0.001)) / 0.001;
        rt.s -= Math.min(1, (turnRate * dt) / Math.max(perStep, 1e-3));
      }
      if (Math.abs(store.target - rt.s) > 0.02) useStore.setState({ target: rt.s });
    } else if (reduced) {
      if (store.phase === 'dragging' || Math.abs(store.target - rt.s) < 0.05) rt.s = store.target;
    } else {
      easing.damp(rt, 's', store.target, carousel.smoothTime * (store.phase === 'dragging' ? 1 : slow), dt);
    }

    // Arrival: the spark climbs to today, then the camera comes in.
    rt.litGoal = litHeight(helix, store.unlocked);
    if (store.phase === 'intro') {
      const start = litHeight(helix, 0);
      const seconds = reduced
        ? 0
        : store.unlocked === 0
          ? 0.4
          : store.lastArrival === store.unlocked
            ? motionSpec.arrivalReturnSeconds
            : motionSpec.arrivalSeconds;
      rt.clock += dt;
      const u = seconds ? Math.min(1, rt.clock / seconds) : 1;
      rt.lit = start + (rt.litGoal - start) * easeOut(u);
      if (u === 1) {
        if (reduced) rt.wide = 0;
        useStore.setState({ phase: 'browsing', lastArrival: store.unlocked });
      }
    } else {
      easing.damp(rt, 'lit', rt.litGoal, 0.3, dt); // only moves when a day unlocks at midnight
      easing.damp(rt, 'wide', 0, 0.28, dt);
    }

    const flared = store.unlocked >= 25 && rt.lit > helix.H - stepHeight(helix) * 0.1;
    easing.damp(rt, 'flare', flared ? 1 : 0, 0.25, dt);
    if (flared && !reduced) rt.burst += dt;
    easing.damp(rt, 'pop', isCardUp(store.phase) ? 1 : 0, 0.15, dt);

    // Screw motion: the turn and the rise both follow the garland's parameter t(s). In loop mode the
    // camera eases to day 15's height and distance and holds there while the tree turns.
    if (reduced) {
      rt.level = store.loop ? 1 : 0;
      rt.drift = drifting || store.zoomed ? 1 : 0;
    } else {
      easing.damp(rt, 'level', store.loop ? 1 : 0, 0.35, dt);
      // The whole tree in view: in drift, or pinched out; mid-pinch it follows the fingers.
      if (gesture.pinch != null) rt.drift = gesture.pinch;
      else easing.damp(rt, 'drift', drifting || store.zoomed ? 1 : 0, 0.5, dt);
    }
    if (short) {
      if (reduced) rt.hs = rt.s;
      else easing.damp(rt, 'hs', rt.s, carousel.smoothTime * slow, dt);
      rt.hOff = rt.hs - rt.s;
    } else {
      if (reduced) rt.hOff = 0;
      else easing.damp(rt, 'hOff', 0, 0.18, dt);
      rt.hs = rt.s + rt.hOff;
    }
    const own = tOf(store.loop ? wrapPos(rt.hs) : rt.hs);
    const t = own + (tOf(LOOP_DAY) - own) * rt.level;
    if (short) {
      if (reduced) rt.phi = rt.turnTo;
      else easing.damp(rt, 'phi', rt.turnTo, carousel.smoothTime * slow, dt);
      const total = Math.abs(rt.turnTo - rt.turnFrom);
      rt.fade = total < 1e-4 ? 1 : Math.max(rt.fade, 1 - Math.abs(rt.turnTo - rt.phi) / total);
      rt.screw = false;
    } else {
      // Day by day the turn follows s again, from wherever a short turn left the tree: the offset
      // eases to whole turns, which look the same.
      const base = turnOf(rt.s);
      if (!rt.screw) {
        rt.shift = rt.phi - base;
        rt.shiftGoal = nearestTurn(0, rt.shift);
        rt.screw = true;
      }
      if (reduced) rt.shift = rt.shiftGoal;
      else easing.damp(rt, 'shift', rt.shiftGoal, 0.18, dt);
      rt.phi = base + rt.shift;
      if (reduced) rt.fade = 1;
      else easing.damp(rt, 'fade', 1, 0.15, dt);
    }
    const sky = store.loop ? loopRotationFor(helix, wrapPos(rt.s)) : rotationFor(helix, rt.s);
    // A short turn's start, a new lap or a change of mode moves it at once: hand that to the sky to ease.
    if (Number.isFinite(rt.skyPhi) && (rt.teleport || Math.abs(sky - rt.skyPhi) > Math.PI)) rt.skyJumps += rt.skyPhi - sky;
    rt.teleport = false;
    rt.skyPhi = sky;
    rt.camY = heightAt(helix, t);

    const aspect = size.width / size.height;
    rt.aspect = aspect;
    const tan = verticalTan(helix, cam, aspect);
    const fov = (2 * Math.atan(tan) * 180) / Math.PI;
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const near =
      (radiusAt(helix, Math.max(0, t)) + cam.distance + (cam.distanceTop - cam.distance) * t) *
      (1 + (cam.loopZoom - 1) * rt.level);
    const far = helix.R + Math.max((helix.H * 0.58) / tan, (helix.R * 1.15) / (tan * aspect));
    const w = rt.wide * rt.wide * (3 - 2 * rt.wide);
    // Drift frames the whole tree as large as the screen allows, the star and the tail in view.
    const fill = cam.driftFill;
    const driftZ = helix.R + Math.max((helix.H * 0.5) / (tan * fill), (helix.R * 1.05) / (tan * aspect * fill));
    const d = rt.drift * rt.drift * (3 - 2 * rt.drift);
    const y = rt.camY + (helix.H * 0.5 - rt.camY) * w;
    const z = near + (far - near) * w;
    camera.position.set(0, y + (helix.H * 0.47 - y) * d, z + (driftZ - z) * d);
    // Loop mode tilts by loopTilt (negative looks up), settling with the camera; the wide arrival shot stays level.
    camera.rotation.set(-Math.atan(cam.loopTilt * tan) * rt.level * (1 - w) * (1 - d), 0, 0);

    const settled = Math.abs(rt.s - store.target) < 0.05 && rt.wide < 0.02 && (!short || (Math.abs(rt.phi - rt.turnTo) < 0.01 && Math.abs(rt.hs - rt.s) < 0.05));
    if (settled !== store.settled) useStore.setState({ settled });
    if (settled && store.pendingOpen != null && store.phase === 'browsing') {
      camera.updateMatrixWorld();
      store.beginOpen(store.pendingOpen, project(store.pendingOpen, camera, size));
    }
  });
  return null;
}

/** The least reach of a hit, in CSS pixels, so even slim ornaments are easy to tap. */
const FINGER_PX = 40;
/** Extra reach around an ornament's drawn outline. */
const MARGIN_PX = 16;

/**
 * The ornament under a point. Each one hangs below the garland, so its hit area is a capsule from
 * the loop down to its bottom. Front ones win over far ones, then the nearest to the point.
 */
function pick(x: number, y: number, camera: PerspectiveCamera, size: { width: number; height: number }) {
  const { helix, ornament } = tuning();
  const px = size.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
  const c = Math.cos(rt.phi);
  const s = Math.sin(rt.phi);
  const boost = ornamentBoost(ornament, size.width / size.height);
  const focusScale = boost.focus(ornament.focusScale);
  const toScreen = (p: Vector3) => {
    p.project(camera);
    return [(p.x * 0.5 + 0.5) * size.width, (-p.y * 0.5 + 0.5) * size.height] as const;
  };
  let best: number | null = null;
  let bestScore = Infinity;
  for (let day = 1; day <= DAYS; day++) {
    const [px0, py0, pz0] = pointAt(helix, tOf(day));
    v.set(px0 * c + pz0 * s, py0, pz0 * c - px0 * s);
    const far = v.z < -0.2;
    const depth = camera.position.z - v.z;
    if (depth <= 0) continue;
    const focus = 1 + (focusScale - 1) * focusOf(day, useStore.getState().loop);
    let d: number;
    if (day === DAYS) {
      // The star sits on its point.
      d = 0.5;
      w.copy(v);
    } else {
      const model = modelForDay(day);
      d = ornamentDiameter(helix, ornament, day) * boost.rest * model.scale * focus;
      w.copy(v).setY(v.y - (model.top + 0.5) * d);
    }
    const reach = Math.max(FINGER_PX, ((d / 2) * px) / depth + MARGIN_PX);
    const [ax, ay] = toScreen(v);
    const [bx, by] = toScreen(w);
    // Distance from the point to the segment from the loop to the bottom.
    const ex = bx - ax;
    const ey = by - ay;
    const len = ex * ex + ey * ey;
    const k = len > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / len)) : 0;
    const dist = Math.hypot(ax + ex * k - x, ay + ey * k - y);
    if (dist > reach) continue;
    const score = dist + (far ? FINGER_PX * 2 : 0);
    if (score < bestScore) {
      best = day;
      bestScore = score;
    }
  }
  return best;
}

/** The centered ornament's rectangle in CSS pixels. */
function project(day: number, camera: PerspectiveCamera, size: { width: number; height: number }): FlyRect {
  const { helix, ornament } = tuning();
  const t = tOf(day);
  // The ornament hangs from its loop on the garland; the card leaves from its middle.
  const model = day < DAYS ? modelForDay(day) : null;
  const boost = ornamentBoost(ornament, size.width / size.height);
  const d = ornamentDiameter(helix, ornament, day) * boost.rest * boost.focus(ornament.focusScale) * (model?.scale ?? 1);
  v.set(0, heightAt(helix, t) - (model ? model.top * d : 0), Math.max(0, radiusAt(helix, t)));
  const depth = camera.position.z - v.z;
  const px = size.height / (2 * depth * Math.tan((camera.fov * Math.PI) / 360));
  v.project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * size.width,
    y: (-v.y * 0.5 + 0.5) * size.height,
    size: d * px,
  };
}
