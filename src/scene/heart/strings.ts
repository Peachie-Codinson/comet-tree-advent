/**
 * The heartstrings' shape: which panes they join, and how far each hangs. Plain vectors, no scene, so the tests
 * can check it. model.ts draws them.
 */
import { Vector3 } from 'three';

/**
 * The strings: two days, and the string's slack (how much longer it is than the straight line between its
 * panes). Drawn at random, once: every day has at least one, and no string's straight line leaves the glass.
 */
export const STRINGS: [a: number, b: number, slack: number][] = [
  [22, 2, 0.11], [19, 20, 0.18], [13, 6, 0.10], [16, 4, 0.12], [12, 18, 0.11], [10, 1, 0.10],
  [7, 17, 0.18], [8, 9, 0.16], [23, 15, 0.14], [5, 21, 0.12], [3, 24, 0.18], [11, 14, 0.11],
  [11, 9, 0.18], [8, 1, 0.13], [17, 11, 0.15], [12, 14, 0.05], [4, 2, 0.13], [3, 21, 0.12],
];

/** The deepest a string of this length and slack hangs below its straight line, at its middle (a shallow curve). */
export const sagOf = (length: number, slack: number) => length * Math.sqrt((3 / 8) * slack);

export interface Face {
  n: Vector3;
  c: Vector3;
  P: Vector3[];
}

const e = new Vector3();
const h = new Vector3();
const x = new Vector3();
/** How far from p along the unit direction `dir` the first of these panes is: Infinity if none is that way. */
export function glassAlong(faces: Face[], p: Vector3, dir: Vector3) {
  let near = Infinity;
  for (const f of faces) {
    const away = f.n.dot(dir);
    if (Math.abs(away) < 1e-6) continue;
    const t = h.copy(f.c).sub(p).dot(f.n) / away;
    if (t <= 1e-6 || t >= near) continue;
    h.copy(p).addScaledVector(dir, t);
    let side = 0;
    const inside = f.P.every((v, i) => {
      e.copy(f.P[(i + 1) % f.P.length]).sub(v);
      const s = Math.sign(x.copy(h).sub(v).cross(e).dot(f.n));
      if (!side) side = s;
      return !s || s === side;
    });
    if (inside) near = t;
  }
  return near;
}

/** A string stops this share of the way to the glass: the rest is clearance, for the notch at the cleft between SAMPLES. */
const CLEAR = 0.75;
const at = new Vector3();
const SAMPLES = [0.03, 0.08, 0.15, 0.23, 0.32, 0.41, 0.5, 0.59, 0.68, 0.77, 0.85, 0.92, 0.97];
/**
 * How deep a string from a to b can hang along `down` before it touches the closed heart's glass: at most
 * `want`. A string near the bottom rests just off the glass instead of going through it.
 */
export function roomFor(faces: Face[], a: Vector3, b: Vector3, down: Vector3, want: number) {
  let room = want;
  for (const t of SAMPLES) {
    at.copy(a).lerp(b, t);
    room = Math.min(room, (CLEAR * glassAlong(faces, at, down)) / (4 * t * (1 - t)));
  }
  return room;
}
