import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Euler,
  CurvePath,
  LineCurve3,
  QuadraticBezierCurve3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { days } from '../content';
import type { OrnamentPattern, OrnamentShape } from '../schema';

/**
 * Ornament models, each about one unit tall and centered on the garland, built from primitives.
 * Every vertex carries aPart, which picks its color in the shader. Glint is gold trim that lights
 * up once the day has been read; seen pieces appear only then. Together they are each shape's mark.
 */
export const PART = { color: 0, snow: 1, dark: 2, gold: 3, glint: 4, seen: 5 } as const;
/** Pattern numbers for the shader; candy is the cane's own stripes. */
export const PATTERN_ID: Record<OrnamentPattern | 'candy', number> = {
  plain: 0,
  stripes: 1,
  dots: 2,
  swirl: 3,
  band: 4,
  segments: 5,
  candy: 6,
};

export interface OrnamentModel {
  geometry: BufferGeometry;
  /** Height of the hanging loop above the center: it hangs from the garland there. */
  top: number;
  /** Size against a bauble: slimmer figures are drawn a little larger to weigh the same. */
  scale: number;
  /** Whether the opened mark (a four-pointed star) is drawn on its face: the baubles. */
  markable: boolean;
}

type Piece = [geometry: BufferGeometry, part: number, at?: [number, number, number], rot?: [number, number, number], scale?: [number, number, number]];

function build(pieces: Piece[]): BufferGeometry {
  const parts = pieces.map(([g, part, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]]) => {
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...scale));
    const flat = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
    const out = new BufferGeometry();
    out.setAttribute('position', flat.getAttribute('position'));
    out.setAttribute('normal', flat.getAttribute('normal'));
    out.setAttribute('aPart', new Float32BufferAttribute(new Array(flat.getAttribute('position').count).fill(part), 1));
    return out;
  });
  const merged = mergeGeometries(parts)!;
  merged.computeBoundingSphere();
  return merged;
}

const cap = (y: number): Piece[] => [
  [new CylinderGeometry(0.075, 0.085, 0.08, 18), PART.gold, [0, y, 0]],
  [new TorusGeometry(0.045, 0.014, 8, 20), PART.gold, [0, y + 0.07, 0]],
];

function star(outer: number, inner: number, depth: number) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const p = new Vector2(Math.cos(a) * r, Math.sin(a) * r);
    if (i) shape.lineTo(p.x, p.y);
    else shape.moveTo(p.x, p.y);
  }
  const g = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/** Small lights dotted round the tree's three tiers, facing every way. */
function fairyLights(): Piece[] {
  const tiers: [y: number, r: number][] = [
    [-0.3, 0.3],
    [-0.08, 0.235],
    [0.12, 0.16],
  ];
  const pieces: Piece[] = [];
  tiers.forEach(([y, r], tier) => {
    for (let i = 0; i < 6; i++) {
      const a = ((i + tier * 0.5) / 6) * Math.PI * 2;
      pieces.push([new SphereGeometry(0.03, 10, 8), PART.seen, [Math.sin(a) * r, y, Math.cos(a) * r]]);
    }
  });
  return pieces;
}

const MODELS: Record<OrnamentShape, () => OrnamentModel> = {
  bauble: () => ({
    geometry: build([[new SphereGeometry(0.46, 44, 30), PART.color, [0, -0.03, 0]], ...cap(0.45)]),
    top: 0.52,
    scale: 1,
    markable: true,
  }),
  star: () => ({
    geometry: build([
      [star(0.5, 0.22, 0.1), PART.color, [0, -0.04, 0]],
      [new TorusGeometry(0.045, 0.014, 8, 20), PART.gold, [0, 0.5, 0]],
      // Seen: a bright star inside the star, on both faces.
      [star(0.21, 0.09, 0.02), PART.seen, [0, -0.04, 0.1]],
      [star(0.21, 0.09, 0.02), PART.seen, [0, -0.04, -0.1]],
    ]),
    top: 0.52,
    scale: 1.12,
    markable: false,
  }),
  snowman: () => ({
    geometry: build([
      [new SphereGeometry(0.25, 32, 22), PART.snow, [0, -0.25, 0]],
      [new SphereGeometry(0.175, 28, 20), PART.snow, [0, 0.09, 0]],
      [new CylinderGeometry(0.11, 0.115, 0.15, 20), PART.dark, [0, 0.34, 0]],
      [new CylinderGeometry(0.18, 0.18, 0.025, 24), PART.dark, [0, 0.265, 0]],
      [new CylinderGeometry(0.117, 0.117, 0.04, 20), PART.color, [0, 0.295, 0]],
      [new TorusGeometry(0.15, 0.038, 10, 28), PART.color, [0, -0.035, 0], [Math.PI / 2 - 0.15, 0, 0]],
      [new SphereGeometry(0.022, 8, 6), PART.dark, [-0.06, 0.13, 0.155]],
      [new SphereGeometry(0.022, 8, 6), PART.dark, [0.06, 0.13, 0.155]],
      [new ConeGeometry(0.024, 0.11, 10), PART.gold, [0, 0.085, 0.21], [Math.PI / 2, 0, 0]],
      [new SphereGeometry(0.026, 8, 6), PART.dark, [0, -0.16, 0.225]],
      [new SphereGeometry(0.026, 8, 6), PART.dark, [0, -0.28, 0.245]],
      // Seen: a little star pinned to the hat.
      [star(0.06, 0.026, 0.012), PART.seen, [0, 0.34, 0.12]],
    ]),
    top: 0.42,
    scale: 1.3,
    markable: false,
  }),
  bell: () => {
    // From the bottom up, so the lathe's faces point outward.
    const profile = [
      [0, -0.36],
      [0.3, -0.36],
      [0.39, -0.37],
      [0.4, -0.33],
      [0.34, -0.27],
      [0.25, -0.14],
      [0.19, 0.04],
      [0.16, 0.2],
      [0.12, 0.32],
      [0.07, 0.36],
      [0, 0.36],
    ].map(([x, y]) => new Vector2(x, y));
    const body = new LatheGeometry(profile, 44);
    body.computeVertexNormals();
    return {
      geometry: build([
        [body, PART.color],
        // Seen: the rim and the clapper ring out in light.
        [new TorusGeometry(0.395, 0.025, 8, 44), PART.glint, [0, -0.35, 0], [Math.PI / 2, 0, 0]],
        [new SphereGeometry(0.075, 14, 10), PART.glint, [0, -0.42, 0]],
        ...cap(0.38),
      ]),
      top: 0.45,
      scale: 1.2,
      markable: false,
    };
  },
  angel: () => ({
    geometry: build([
      [new ConeGeometry(0.27, 0.62, 36, 1, true), PART.color, [0, -0.19, 0]],
      [new CylinderGeometry(0.27, 0.27, 0.01, 36), PART.color, [0, -0.5, 0]],
      [new SphereGeometry(0.115, 22, 16), PART.snow, [0, 0.2, 0]],
      // Seen: the halo shines.
      [new TorusGeometry(0.1, 0.02, 8, 28), PART.glint, [0, 0.37, 0], [Math.PI / 2 - 0.2, 0, 0]],
      [new SphereGeometry(0.2, 22, 16), PART.snow, [-0.2, 0.02, -0.08], [0, 0, 0.55], [0.32, 1, 0.55]],
      [new SphereGeometry(0.2, 22, 16), PART.snow, [0.2, 0.02, -0.08], [0, 0, -0.55], [0.32, 1, 0.55]],
    ]),
    top: 0.42,
    scale: 1.35,
    markable: false,
  }),
  tree: () => ({
    geometry: build([
      [new ConeGeometry(0.38, 0.38, 32), PART.color, [0, -0.2, 0]],
      [new ConeGeometry(0.3, 0.32, 32), PART.color, [0, 0.02, 0]],
      [new ConeGeometry(0.21, 0.27, 32), PART.color, [0, 0.21, 0]],
      [new CylinderGeometry(0.06, 0.07, 0.12, 12), PART.dark, [0, -0.44, 0]],
      // Seen: the star on top lights, and so do fairy lights on the branches.
      [star(0.075, 0.033, 0.03), PART.glint, [0, 0.39, 0]],
      ...fairyLights(),
    ]),
    top: 0.47,
    scale: 1.25,
    markable: false,
  }),
  gift: () => ({
    geometry: build([
      [new BoxGeometry(0.6, 0.52, 0.6), PART.color, [0, -0.17, 0]],
      // Seen: the ribbon and the bow light up, the gift unwrapped.
      [new BoxGeometry(0.11, 0.535, 0.615), PART.glint, [0, -0.17, 0]],
      [new BoxGeometry(0.615, 0.535, 0.11), PART.glint, [0, -0.17, 0]],
      [new TorusGeometry(0.085, 0.028, 8, 20), PART.glint, [-0.08, 0.16, 0], [0, 0, 0.5], [1, 1, 0.6]],
      [new TorusGeometry(0.085, 0.028, 8, 20), PART.glint, [0.08, 0.16, 0], [0, 0, -0.5], [1, 1, 0.6]],
    ]),
    top: 0.24,
    scale: 1.3,
    markable: false,
  }),
  cane: () => {
    const path = new CurvePath<Vector3>();
    path.add(new LineCurve3(new Vector3(0.12, -0.5, 0), new Vector3(0.12, 0.2, 0)));
    path.add(new QuadraticBezierCurve3(new Vector3(0.12, 0.2, 0), new Vector3(0.12, 0.47, 0), new Vector3(-0.05, 0.45, 0)));
    path.add(new QuadraticBezierCurve3(new Vector3(-0.05, 0.45, 0), new Vector3(-0.2, 0.43, 0), new Vector3(-0.2, 0.25, 0)));
    return {
      geometry: build([
        [new TubeGeometry(path, 80, 0.085, 14), PART.color],
        // Seen: a bow tied round the neck.
        [new TorusGeometry(0.07, 0.022, 8, 20), PART.seen, [0.05, 0.1, 0.09], [0, 0, 0.35], [1, 0.7, 0.6]],
        [new TorusGeometry(0.07, 0.022, 8, 20), PART.seen, [0.19, 0.1, 0.09], [0, 0, -0.35], [1, 0.7, 0.6]],
        [new SphereGeometry(0.035, 10, 8), PART.seen, [0.12, 0.1, 0.1]],
        [new CylinderGeometry(0.018, 0.018, 0.12, 8), PART.seen, [0.09, 0.02, 0.1], [0, 0, -0.35]],
        [new CylinderGeometry(0.018, 0.018, 0.12, 8), PART.seen, [0.15, 0.02, 0.1], [0, 0, 0.35]],
      ]),
      top: 0.52,
      scale: 1.45,
      markable: false,
    };
  },
};

const cache = new Map<OrnamentShape, OrnamentModel>();
export function ornamentModel(shape: OrnamentShape): OrnamentModel {
  if (!cache.has(shape)) cache.set(shape, MODELS[shape]());
  return cache.get(shape)!;
}

/** When a day's header names no ornament: a mix of baubles in different patterns and figures. */
const DEFAULTS: [OrnamentShape, OrnamentPattern?][] = [
  ['bauble', 'stripes'],
  ['star'],
  ['snowman'],
  ['bauble', 'dots'],
  ['bell'],
  ['angel'],
  ['bauble', 'swirl'],
  ['gift'],
  ['tree'],
  ['bauble', 'band'],
  ['cane'],
  ['bauble', 'segments'],
];

export function ornamentFor(day: number, chosen: { ornament?: OrnamentShape; pattern?: OrnamentPattern }) {
  const [shape, pattern] = DEFAULTS[(day - 1) % DEFAULTS.length];
  const s = chosen.ornament ?? (chosen.pattern ? 'bauble' : shape);
  const p: OrnamentPattern | 'candy' = s === 'cane' ? 'candy' : (chosen.pattern ?? (s === shape ? pattern : undefined) ?? 'plain');
  return { shape: s, pattern: PATTERN_ID[p] };
}

/** The model hanging for a day (1 to 24). */
export const modelForDay = (day: number) => ornamentModel(ornamentFor(day, days[day - 1]).shape);
