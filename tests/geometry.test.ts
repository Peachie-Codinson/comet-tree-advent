import { describe, expect, it } from 'vitest';
import { tunable } from '../src/config';
import { dragTarget, pxPerStep, releaseTarget } from '../src/geometry/carousel';
import {
  litHeight,
  ornamentDiameter,
  pointAt,
  radiusAt,
  rotationFor,
  sampleCurve,
  stepAngle,
  stepHeight,
  tOf,
  verticalTan,
} from '../src/geometry/helix';

const h = tunable.helix;

describe('helix', () => {
  it('spaces ornaments equally in height and angle', () => {
    expect(stepHeight(h)).toBeCloseTo(h.H / 24);
    expect((stepAngle(h) * 180) / Math.PI).toBeCloseTo((360 * h.N) / 24);
    for (let k = 2; k <= 25; k++) expect(pointAt(h, tOf(k))[1] - pointAt(h, tOf(k - 1))[1]).toBeCloseTo(h.H / 24);
  });
  it('runs from the front of the base to the apex', () => {
    expect(pointAt(h, tOf(1))).toEqual([0, 0, h.R]);
    const [x, y, z] = pointAt(h, tOf(25));
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(h.H);
    expect(z).toBeCloseTo(0);
  });
  it('turns the centered point to the front, with the next one to the right', () => {
    const turned = (k: number, s: number) => {
      const [x, , z] = pointAt(h, tOf(k));
      const a = rotationFor(h, s);
      return { x: x * Math.cos(a) + z * Math.sin(a), z: z * Math.cos(a) - x * Math.sin(a) };
    };
    for (let s = 1; s < 24; s++) {
      expect(turned(s, s).x).toBeCloseTo(0);
      expect(turned(s, s).z).toBeCloseTo(radiusAt(h, tOf(s)));
      expect(turned(s + 1, s).x).toBeGreaterThan(0);
    }
  });
  it('flares the tail past R', () => {
    const tail = sampleCurve(h, 10)[0];
    expect(tail[1]).toBeCloseTo(-h.H * h.overshoot);
    expect(Math.hypot(tail[0], tail[2])).toBeGreaterThan(h.R * (1 + h.overshoot));
  });
  it('lights up to the ornament of the day, and nothing before day 1', () => {
    expect(litHeight(h, 5)).toBeCloseTo((h.H * 4) / 24);
    expect(litHeight(h, 25)).toBeCloseTo(h.H);
    expect(litHeight(h, 0)).toBeLessThan(-h.H * h.overshoot);
  });
  it('keeps resting ornaments clear of their neighbors', () => {
    for (let k = 1; k < 24; k++) {
      const a = ornamentDiameter(h, tunable.ornament, k);
      const b = ornamentDiameter(h, tunable.ornament, k + 1);
      expect(a / 2 + b / 2).toBeLessThan(stepHeight(h));
    }
  });
  it('fits one neighbor on each side of an upright iPhone', () => {
    const aspect = 390 / 844;
    const depth = tunable.camera.distance + h.R - h.R * Math.cos(stepAngle(h));
    expect(verticalTan(h, tunable.camera, aspect) * aspect * depth).toBeGreaterThan(h.R * Math.sin(stepAngle(h)));
  });
});

describe('carousel', () => {
  it('scales with the viewport', () => {
    expect(pxPerStep(390)).toBeCloseTo(109.2);
    expect(pxPerStep(200)).toBe(90);
    expect(pxPerStep(1440)).toBe(220);
  });
  it('follows the finger, with resistance past the ends', () => {
    expect(dragTarget(7, -100, 100)).toBe(8);
    expect(dragTarget(1, 100, 100)).toBeCloseTo(0.7);
    expect(dragTarget(25, -200, 100)).toBeCloseTo(25.6);
  });
  it('snaps on release, projects by speed and caps a flick at 4 steps', () => {
    expect(releaseTarget(7.4, 0)).toBe(7);
    expect(releaseTarget(7.4, 4)).toBe(8);
    expect(releaseTarget(7, 400)).toBe(11);
    expect(releaseTarget(7, -400)).toBe(3);
    expect(releaseTarget(0.7, 0)).toBe(1);
    expect(releaseTarget(24.5, 100)).toBe(25);
  });
});
