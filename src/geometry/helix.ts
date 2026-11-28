import { DAYS } from '../config';

export interface Helix {
  H: number;
  R: number;
  N: number;
  overshoot: number;
}
export type Vec3 = [x: number, y: number, z: number];

/** Fractional ornament index s (1 to 25) to curve parameter t (0 to 1). */
export const tOf = (s: number) => (s - 1) / (DAYS - 1);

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
