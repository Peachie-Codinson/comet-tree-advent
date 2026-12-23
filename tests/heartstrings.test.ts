import { Euler, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import heart from '../src/scene/heart/heart.json';
import { glassAlong, roomFor, sagOf, STRINGS } from '../src/scene/heart/strings';

const v = (a: number[]) => new Vector3(a[0], a[1], a[2]);
const faces = heart.days.map((d) => ({ n: v(d.normal), c: v(d.centroid), P: d.polygon.map(v) }));
const end = (day: number) => faces[day - 1].c.clone().addScaledVector(faces[day - 1].n, -0.012);

describe('heartstrings', () => {
  it('joins every day at least once, never the same two twice', () => {
    expect(new Set(STRINGS.flatMap(([a, b]) => [a, b])).size).toBe(24);
    expect(new Set(STRINGS.map(([a, b]) => [a, b].sort((x, y) => x - y).join())).size).toBe(STRINGS.length);
    for (const [a, b, slack] of STRINGS) {
      expect(a).not.toBe(b);
      expect(slack).toBeGreaterThan(0);
    }
  });

  it('hangs inside the closed glass, however the heart is turned', () => {
    let hanging = 0;
    let deepest = 0;
    let n = 0;
    for (let k = 0; k < 60; k++) {
      const down = new Vector3(0, -1, 0).applyQuaternion(new Quaternion().setFromEuler(new Euler(k * 0.7, k * 1.3, k * 0.4)));
      for (const [a, b, slack] of STRINGS) {
        const [from, to] = [end(a), end(b)];
        const want = sagOf(from.distanceTo(to), slack);
        const sag = roomFor(faces, from, to, down, want);
        expect(sag).toBeGreaterThan(0);
        n++;
        if (sag > want * 0.6) hanging++;
        for (let t = 0.05; t < 1; t += 0.05) {
          const p = from.clone().lerp(to, t);
          deepest = Math.max(deepest, 4 * t * (1 - t) * sag - glassAlong(faces, p, down));
        }
      }
    }
    expect(deepest).toBeLessThan(0.01);
    expect(hanging / n).toBeGreaterThan(0.5);
  });
});
