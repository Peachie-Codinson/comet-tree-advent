import { DAYS } from '../config';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const clampIndex = (s: number) => clamp(s, 1, DAYS);
/** Keeps a target on the tree, except in loop mode, which has no ends. */
export const keepIndex = (s: number, loop: boolean) => (loop ? s : clampIndex(s));
export const pxPerStep = (viewportWidth: number) => clamp(viewportWidth * 0.28, 90, 220);

const RESISTANCE = 0.3;
const PROJECTION_SECONDS = 0.25;
const MAX_FLICK = 4;
export const WHEEL_PX_PER_STEP = 80;

/** Target while the finger is down. Past either end only 30% of the movement counts; a loop has no ends. */
export function dragTarget(start: number, dx: number, step: number, loop = false) {
  const raw = start - dx / step;
  if (loop) return raw;
  if (raw < 1) return 1 + (raw - 1) * RESISTANCE;
  if (raw > DAYS) return DAYS + (raw - DAYS) * RESISTANCE;
  return raw;
}

/** Where a release lands: projected forward by speed (steps/s), at most 4 steps, then snapped. */
export function releaseTarget(s: number, stepsPerSecond: number, loop = false) {
  const throwBy = clamp(stepsPerSecond * PROJECTION_SECONDS, -MAX_FLICK, MAX_FLICK);
  const landed = Math.round(s + throwBy);
  return loop ? landed : clampIndex(landed);
}

/*
 * Loop mode: the carousel position runs on past 25 and back below 1, and every 25 steps it is the
 * same day again. Outside loop mode positions stay within 1 to 25 and these reduce to the plain ones.
 */

/** In loop mode the camera holds at this day's height and distance. */
export const LOOP_DAY = 15;

/** A position brought into [1, 26): day 25 runs on into the next lap's day 1. */
export const wrapPos = (s: number) => ((((s - 1) % DAYS) + DAYS) % DAYS) + 1;

/** The day centered at position s. */
export const dayAt = (s: number, loop: boolean) =>
  loop ? ((((Math.round(s) - 1) % DAYS) + DAYS) % DAYS) + 1 : Math.round(clampIndex(s));

/** How many steps position s is from a day: around the loop either way, in loop mode. */
export function gap(s: number, day: number, loop: boolean) {
  if (!loop) return Math.abs(s - day);
  const d = Math.abs(wrapPos(s) - day);
  return Math.min(d, DAYS - d);
}

/** The position of a day nearest to s: the day itself, or in loop mode its copy on the nearest lap. */
export function nearest(s: number, day: number, loop: boolean) {
  if (!loop) return day;
  const delta = ((((day - wrapPos(s)) % DAYS) + DAYS * 1.5) % DAYS) - DAYS / 2;
  return Math.round(s + delta);
}
