import { DAYS } from '../config';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const clampIndex = (s: number) => clamp(s, 1, DAYS);
export const pxPerStep = (viewportWidth: number) => clamp(viewportWidth * 0.28, 90, 220);

const RESISTANCE = 0.3;
const PROJECTION_SECONDS = 0.25;
const MAX_FLICK = 4;
export const WHEEL_PX_PER_STEP = 80;

/** Target while the finger is down. Past either end only 30% of the movement counts. */
export function dragTarget(start: number, dx: number, step: number) {
  const raw = start - dx / step;
  if (raw < 1) return 1 + (raw - 1) * RESISTANCE;
  if (raw > DAYS) return DAYS + (raw - DAYS) * RESISTANCE;
  return raw;
}

/** Where a release lands: projected forward by speed (steps/s), at most 4 steps, then snapped. */
export function releaseTarget(s: number, stepsPerSecond: number) {
  const throwBy = clamp(stepsPerSecond * PROJECTION_SECONDS, -MAX_FLICK, MAX_FLICK);
  return clampIndex(Math.round(s + throwBy));
}
