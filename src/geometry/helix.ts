import { DAYS } from '../config';

export interface Helix {
  H: number;
  R: number;
  N: number;
  overshoot: number;
}
export type Vec3 = [x: number, y: number, z: number];

/**
 * How the days ease up the curve: 1 = equal steps in height, which crowds them near the star where
 * the spiral is small. Below 1 the steps grow toward the top, keeping neighbors about evenly apart.
 */
export const SPREAD = 0.65;

/** Fractional ornament index s (1 to 25) to curve parameter t (0 to 1). */
export function tOf(s: number) {
  const u = (s - 1) / (DAYS - 1);
  // Past the star (a drag beyond the end) it carries on evenly.
  return u <= 1 ? 1 - (1 - u) ** SPREAD : u;
}

/** The inverse of tOf: the fractional day at curve parameter t. */
export function sOf(t: number) {
  const u = t <= 1 ? 1 - (1 - t) ** (1 / SPREAD) : t;
  return u * (DAYS - 1) + 1;
}

export const heightAt = (h: Helix, t: number) => h.H * t;
export const angleAt = (h: Helix, t: number) => 2 * Math.PI * h.N * t;

/** Linear taper to the apex. Below ornament 1 the tail flares slightly past R. */
export const radiusAt = (h: Helix, t: number) => h.R * (1 - t + (t < 0 ? 25 * t * t : 0));

export function pointAt(h: Helix, t: number): Vec3 {
  const r = radiusAt(h, t);
  const a = angleAt(h, t);
  return [r * Math.sin(a), heightAt(h, t), r * Math.cos(a)];
}

/** Tree rotation that turns the point at s to face the camera. */
export const rotationFor = (h: Helix, s: number) => -angleAt(h, tOf(s));

/**
 * The same for loop mode, where s runs on past 25: from day 25 the tree turns on, the same way, to
 * the next whole turn, where day 1 comes round again, and so on lap after lap.
 */
export function loopRotationFor(h: Helix, s: number) {
  const lapAngle = 2 * Math.PI * Math.ceil(h.N + 0.25);
  const lap = Math.floor((s - 1) / (DAYS));
  const local = s - lap * DAYS; // in [1, 26)
  const top = angleAt(h, 1);
  const angle = local <= DAYS ? angleAt(h, tOf(local)) : top + (lapAngle - top) * (local - DAYS);
  return -(angle + lap * lapAngle);
}

/** The turn equal to goal, give or take whole turns, nearest to from: the shortest way round. */
export const nearestTurn = (goal: number, from: number) => goal + 2 * Math.PI * Math.round((from - goal) / (2 * Math.PI));

export const stepHeight = (h: Helix) => h.H / (DAYS - 1);
export const stepAngle = (h: Helix) => (2 * Math.PI * h.N) / (DAYS - 1);

/** Garland samples from the tail's end to the apex, evenly spaced in t. */
export function sampleCurve(h: Helix, count: number): Vec3[] {
  return Array.from({ length: count }, (_, i) =>
    pointAt(h, -h.overshoot + (1 + h.overshoot) * (i / (count - 1))),
  );
}

/** Height up to which the garland is lit with d days unlocked. Zero days sits below the whole tail. */
export const litHeight = (h: Helix, d: number) =>
  d <= 0 ? -h.H * h.overshoot - stepHeight(h) : heightAt(h, tOf(d));

export const ornamentDiameter = (h: Helix, size: { base: number; top: number }, day: number) =>
  stepHeight(h) * (size.base + (size.top - size.base) * tOf(day));

/**
 * How much larger the ornaments are drawn on an upright screen, at rest and when centered: in full
 * at a phone's shape (width/height 0.65 or less), easing off to none at square.
 */
export function ornamentBoost(size: { phoneRest: number; phoneFocus: number }, aspect: number) {
  const x = Math.min(1, Math.max(0, (1 - aspect) / 0.35));
  const k = x * x * (3 - 2 * x);
  const rest = 1 + (size.phoneRest - 1) * k;
  const centered = 1 + (size.phoneFocus - 1) * k;
  /** focus: the growth when centered, on top of the rest size. */
  return { rest, focus: (focusScale: number) => (focusScale * centered) / rest };
}

/** tan(half vertical fov). Upright screens widen until one neighbor fits on each side. */
export function verticalTan(
  h: Helix,
  cam: { distance: number; wideTan: number; maxTan: number },
  aspect: number,
) {
  const a = stepAngle(h);
  const need = (h.R * Math.sin(a) + 0.3) / (cam.distance + h.R * (1 - Math.cos(a)));
  return Math.min(cam.maxTan, Math.max(cam.wideTan, need / aspect));
}
