/**
 * The day-25 heart: a heart cut like a gemstone, 24 flat panes of stained glass, one per day, around a
 * light at its center (the node). Built once, in plain three.js; scene/heart/Heart.tsx places it on
 * the star and moves it. The cut comes from scripts/make_heart_gem.py (heart.json); docs/heart-design.md
 * explains it. Everything that never changes (each pane's color, where its card sits, which days the
 * heartstrings join) is written out below rather than worked out on every visit.
 */
import {
  AdditiveBlending,
  type Blending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PointLight,
  ShaderMaterial,
  Quaternion,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { CARD_ASPECT } from '../../config';
import { getDay } from '../../content';
import heart from './heart.json';
import { roomFor, sagOf, STRINGS } from './strings';

/**
 * Each day's glass, days 1 to 24: ten hues pulled from photos of real stained glass, made pastel, and
 * arranged so that panes sharing an edge never repeat a color and differ clearly in lightness.
 */
const COLORS = [
  '#f2caa7', '#f2eba7', '#f2caa7', '#aaa7f2', '#f2bba7', '#f2a7b9', '#a7e0f2', '#f2a9a7',
  '#f2eba7', '#f2a9a7', '#d4f2a7', '#f2a9a7', '#a7f2d3', '#a7bef2', '#a7f2d3', '#a7bef2',
  '#a7e0f2', '#a7bef2', '#f2caa7', '#aaa7f2', '#f2bba7', '#f2a7b9', '#d4f2a7', '#f2bba7',
];
/**
 * Where each day's card sits in its pane, before CARD_ZOOM: its width, its middle (across, up) from the
 * pane's center, and its turn, in radians. The largest card that fits, centered on the pane's area,
 * turned only where that buys real room. (The heart is symmetric, so the days pair up.)
 */
const FITS: [number, number, number, number][] = [
  [0.29683, 0.01231, -0.0187, 0.45379], [0.29683, -0.01231, -0.0187, -0.45379],
  [0.25434, -0.03084, 0.03146, 0.45379], [0.27202, 0.01871, 0.033, -0.73304],
  [0.28465, 0.02781, 0.01357, -1.18682], [0.30368, 0.02488, -0.01567, 0.13963],
  [0.31851, 0.02249, -0.04136, 0.80285], [0.31851, -0.02249, -0.04136, -0.80285],
  [0.30368, -0.02488, -0.01567, -0.13963], [0.28465, -0.02781, 0.01357, 1.18682],
  [0.27202, -0.01871, 0.033, 0.73304], [0.25434, 0.03084, 0.03146, -0.45379],
  [0.25434, -0.03084, 0.03146, 0.45379], [0.27202, 0.01871, 0.033, -0.73304],
  [0.28465, 0.02781, 0.01357, -1.18682], [0.30368, 0.02488, -0.01567, 0.13963],
  [0.31851, 0.02249, -0.04136, 0.80285], [0.31851, -0.02249, -0.04136, -0.80285],
  [0.30368, -0.02488, -0.01567, -0.13963], [0.28465, -0.02781, 0.01357, 1.18682],
  [0.27202, -0.01871, 0.033, 0.73304], [0.25434, 0.03084, 0.03146, -0.45379],
  [0.29683, 0.01231, -0.0187, 0.45379], [0.29683, -0.01231, -0.0187, -0.45379],
];
/**
 * Faces that narrow to the heart's point clip the bottom of a centered card, where its title is: those
 * cards sit higher, by this share of the card's height.
 */
const CARD_RAISE: Record<number, number> = { 7: 0.1, 8: 0.1, 17: 0.1, 18: 0.1 };
/** The card is grown this much past the largest that fits: its corners are trimmed, its middle fills the pane. */
const CARD_ZOOM = 1.2;
/** How much of its color a pane keeps when it lifts to show a card: little, so the card reads clearly. */
const FRONT_TINT = 0.3;
/**
 * Seen from behind, a card shows the same picture as if through its pane's colored glass: this much of
 * the picture shows, the rest is the pane's color, softened, then darkened, so the backs recede.
 */
const BACK_SHOW = 0.35;
const BACK_DARK = 0.35;
/** Panes seen from inside (the far side of the heart) are dimmed this much, so the near side leads. */
const FAR_DIM = 0.68;
/** How far a lifted pane comes forward, and how much larger it gets, to cover the gap it leaves. */
export const LIFT = 0.12;
const GROW = 0.1;
/** How far panes float out when the heart opens, in heart radii. */
export const SPREAD = 0.62;
/** The heartstrings: a dim warm thread when closed, glowing softly when the heart is open. */
const STRING_DIM = new Color(0.62, 0.4, 0.16);
const STRING_GLOW = new Color(1.0, 0.62, 0.36);
/** Half a string's thickness. */
const STRING_R = 0.006;
/**
 * The light at the center is a star, warm white like the one on the tree: a bright core and short rays inside a
 * soft yellow glow, kept gentle so it lights the heart without taking it over. NODE is the small bead, CORE the
 * soft white around it, RAYS the four points (and fainter diagonals).
 */
const NODE = new Color(1.7, 1.55, 1.25);
const CORE = new Color(0.95, 0.88, 0.7);
const RAYS = new Color(0.85, 0.72, 0.45);
const GLOW = new Color(0.62, 0.44, 0.16);
/** Sizes, in heart radii: the core, the rays, and the glow. */
const CORE_SIZE = 0.3;
const RAYS_SIZE = 1.0;
const GLOW_SIZE = 1.1;
/** How much the heartbeat swells the light: a breath, not a flash. */
const BEAT = 0.35;
/** The light while a day is focused, so the pane in front holds the eye. */
const FOCUS_DIM = 0.3;
/** How fast a landed card's face comes back on its pane (per second, eased): over the flier's fade, 0.36 s. */
const CARD_FADE_IN = 8;
/**
 * Closed, the light is drawn over the glass, to shine through it like a lantern. Open, it is drawn among the
 * cards instead, so a card in front hides it; and its glow is softer, to light the cards, not cover them.
 * The two cross-fade as the heart opens. Each is [glow, rays, core].
 */
const THROUGH = [1, 0.7, 1] as const;
const AMONG = [0.55, 0.8, 1] as const;

/**
 * The renderer here draws without tone mapping (the tree's colors are set by hand), but the glass was
 * tuned under ACES: its own pixels take the curve.
 */
const ACES = /* glsl */ `
  vec3 heartTone(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
`;

const v3 = (a: number[]) => new Vector3(a[0], a[1], a[2]);

interface DayFace {
  day: number;
  n: Vector3;
  c: Vector3;
  P: Vector3[];
}
const days: DayFace[] = heart.days.map((d) => ({ day: d.day, n: v3(d.normal), c: v3(d.centroid), P: d.polygon.map(v3) }));
/** The node: the light at the heart's center, which it turns about. */
export const AV = v3(heart.avNode);
const UP = v3(heart.up);
/** The heart's radius about the node. */
export const R = Math.max(...days.flatMap((d) => d.P.map((p) => p.distanceTo(AV))));

export interface Pane {
  day: number;
  n: Vector3;
  c: Vector3;
  /** The pane and its card, floated out together. */
  g: Group;
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  cardMesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** Straight out from the node: where the pane floats when the heart opens. */
  out: Vector3;
  /** The card's up, in the heart: a focused pane is turned so this points up the screen. */
  cardUp: Vector3;
  /** The card's middle in the pane, lifted, and its height. */
  cardAt: Vector3;
  cardH: number;
  lift: number;
  liftTo: number;
  /** How much of the card shows on the pane, 0 to 1: it fades back in as its card lands from a flight. */
  shown: number;
  card: Texture | null;
}

/**
 * The card: its art inside the card, and nothing past its edges, so the lifted pane in front shows through
 * there as clear glass in its own tint. (It stays opaque, not blended: the glass only refracts opaque
 * things behind it.)
 */
function cardMaterial(tint: Color) {
  const m = new MeshBasicMaterial({ color: 0x000000, side: DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: tint };
    sh.fragmentShader = `uniform vec3 uTint;\n${ACES}\n${sh.fragmentShader}`
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
           vec2 e = step(vec2(0.0), vMapUv) * step(vMapUv, vec2(1.0));
           vec4 texel = texture2D(map, clamp(vMapUv, 0.0, 1.0));
           if (texel.a * e.x * e.y < 0.5) discard; // past the card's edges, and its rounded corners
           if (!gl_FrontFacing) {
             // From behind: the same picture, softened, mostly the pane's color, and dark.
             vec2 uv = clamp(vMapUv, 0.0, 1.0), o = vec2(0.006, 0.0035);
             vec3 soft = (texel.rgb + texture2D(map, uv + o).rgb + texture2D(map, uv - o).rgb
                        + texture2D(map, uv + vec2(o.x, -o.y)).rgb + texture2D(map, uv - vec2(o.x, -o.y)).rgb) / 5.0;
             texel.rgb = mix(uTint, soft, ${BACK_SHOW.toFixed(3)}) * ${BACK_DARK.toFixed(3)};
           }
           diffuseColor.rgb *= texel.rgb;
         #endif`,
      )
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = heartTone(gl_FragColor.rgb);');
  };
  return m;
}

/** A pane of glass. When lifted it moves out by LIFT, grows by GROW, and keeps FRONT_TINT of its color. */
function glassMaterial(d: DayFace, envMap: Texture | null) {
  const m = new MeshPhysicalMaterial({
    vertexColors: true,
    transmission: 1,
    thickness: 0.12,
    ior: 1.52,
    roughness: 0.14,
    metalness: 0,
    // Soft glints only: the glass should glow with its color, not shine.
    specularIntensity: 0.45,
    clearcoat: 0.08,
    clearcoatRoughness: 0.3,
    side: DoubleSide,
    envMap,
    envMapIntensity: 0.1,
  });
  m.userData.u = {
    uLift: { value: 0 },
    uDim: { value: 1 },
    uDayN: { value: d.n },
    uDayC: { value: d.c },
    uGrow: { value: GROW },
    uLiftBy: { value: LIFT },
    uTint: { value: FRONT_TINT },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute float aMid;
         uniform float uLift, uGrow, uLiftBy; uniform vec3 uDayN, uDayC;
         varying float vMid; varying vec3 vLocal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed = mix(transformed, uDayC + (transformed - uDayC) * (1.0 + uGrow) + uDayN * uLiftBy, uLift);
         vMid = aMid; vLocal = position;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         ${ACES}
         uniform float uLift, uDim, uTint; varying float vMid; varying vec3 vLocal;
         float hsh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
         float vnoise(vec3 p){
           vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
           return mix(mix(mix(hsh(i),hsh(i+vec3(1,0,0)),f.x),mix(hsh(i+vec3(0,1,0)),hsh(i+vec3(1,1,0)),f.x),f.y),
                      mix(mix(hsh(i+vec3(0,0,1)),hsh(i+vec3(1,0,1)),f.x),mix(hsh(i+vec3(0,1,1)),hsh(i+vec3(1,1,1)),f.x),f.y),f.z);
         }`,
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vColor.rgb, mix(vec3(1.0), vColor.rgb, uTint), uLift);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec3 hp = vLocal * 16.0;
         normal = normalize(normal + 0.07 * (vec3(vnoise(hp), vnoise(hp + 5.2), vnoise(hp + 9.7)) - 0.5) * (1.0 - uLift));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float facing = abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)));
         totalEmissiveRadiance += vColor.rgb * vColor.rgb * (0.12 + 0.28 * facing) * (1.0 - 0.7 * uLift);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
         float lead = 1.0 - smoothstep(0.0, fwidth(vMid) * 0.8, vMid);
         float far = gl_FrontFacing ? 1.0 : ${FAR_DIM.toFixed(3)};
         gl_FragColor.rgb = mix(heartTone(gl_FragColor.rgb) * uDim * far, vec3(0.04, 0.035, 0.03), lead * 0.45);`,
      );
  };
  return m;
}

const loader = new TextureLoader();

/** Four thin rays, and four fainter, shorter diagonals, fading from the middle: a star's points. */
function raysTexture() {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  const ray = (along: number, across: number, len: number) =>
    along > len ? 0 : (1 - along / len) ** 2.2 * Math.exp(-((across / (0.012 + 0.01 * along)) ** 2));
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = Math.abs((i + 0.5) / N - 0.5) * 2;
      const y = Math.abs((j + 0.5) / N - 0.5) * 2;
      const u = (x + y) / Math.SQRT2;
      const v = Math.abs(x - y) / Math.SQRT2;
      const a = Math.min(1, ray(x, y, 1) + ray(y, x, 1) + 0.45 * ray(u, v, 0.45));
      const k = (j * N + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(255 * a);
    }
  g.putImageData(img, 0, 0);
  return new CanvasTexture(c);
}

/** A soft round glow, bright in the middle and fading to nothing at the edge. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(255,255,255,0.75)');
  r.addColorStop(0.4, 'rgba(255,255,255,0.22)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** The turn that puts a pane square to the camera, with up (heart-up by default) as near screen-up as it goes. */
export function anchor(n: Vector3, up = UP) {
  const Z = new Vector3(0, 0, 1);
  const q1 = new Quaternion().setFromUnitVectors(n.clone().normalize(), Z);
  const u = up.clone().applyQuaternion(q1);
  return new Quaternion().setFromAxisAngle(Z, Math.atan2(u.x, u.y)).multiply(q1);
}

export type HeartModel = ReturnType<typeof buildHeart>;

/** Everything in the heart, centered on its node. */
export function buildHeart(envMap: Texture | null) {
  const root = new Group();
  // root is placed on the star; spin turns and shifts the heart; body sets its node at spin's origin.
  const spin = new Group();
  const body = new Group();
  body.position.copy(AV).multiplyScalar(-1);
  root.add(spin);
  spin.add(body);

  root.add(new HemisphereLight(0xb8c4ff, 0x20152a, 0.6));
  const key = new DirectionalLight(0xfff1dd, 1.4);
  key.position.set(2.5, 3, 4);
  const aim = new Object3D();
  root.add(key, aim);
  key.target = aim;

  const panes: Pane[] = days.map((d) => {
    const color = new Color(COLORS[d.day - 1]);
    const pos: number[] = [];
    const col: number[] = [];
    const mid: number[] = [];
    const nrm: number[] = [];
    for (let k = 0; k < d.P.length; k++) {
      for (const [p, m] of [
        [d.c, 1],
        [d.P[k], 0],
        [d.P[(k + 1) % d.P.length], 0],
      ] as [Vector3, number][]) {
        pos.push(p.x, p.y, p.z);
        col.push(color.r, color.g, color.b);
        mid.push(m);
        nrm.push(d.n.x, d.n.y, d.n.z);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    geo.setAttribute('aMid', new Float32BufferAttribute(mid, 1));
    geo.computeBoundingSphere();
    const g = new Group();
    body.add(g);
    const mesh = new Mesh(geo, glassMaterial(d, envMap));
    mesh.userData.day = d.day;
    g.add(mesh);
    // Straight out from the node: the gap between the front and back halves then matches the gaps between
    // neighbors on the same side, and the two faces beside the cleft, which face each other, never cross.
    const out = d.c.clone().sub(AV).normalize();

    // The day's card, waiting just behind where the lifted pane will be.
    const up = UP.clone().sub(d.n.clone().multiplyScalar(UP.dot(d.n)));
    if (up.lengthSq() < 1e-6) up.set(0, 0, 1);
    up.normalize();
    const right = new Vector3().crossVectors(up, d.n);
    const [fw, fx, fy, th] = FITS[d.day - 1];
    const s = 1 + GROW;
    const W = fw * CARD_ZOOM * s;
    const H = W * CARD_ASPECT;
    const cr = [Math.cos(th), Math.sin(th)];
    const cu = [-Math.sin(th), Math.cos(th)];
    const cardUp = right.clone().multiplyScalar(cu[0]).add(up.clone().multiplyScalar(cu[1])).normalize();
    const raise = (CARD_RAISE[d.day] ?? 0) * H;
    const x0 = fx + (cu[0] * raise) / s;
    const y0 = fy + (cu[1] * raise) / s;
    const cpos: number[] = [];
    const cuv: number[] = [];
    const cidx: number[] = [];
    for (const p of [d.c.clone(), ...d.P.map((p) => d.c.clone().add(p.clone().sub(d.c).multiplyScalar(s)))]) {
      cpos.push(p.x, p.y, p.z);
      const x = p.clone().sub(d.c).dot(right) - x0 * s;
      const y = p.clone().sub(d.c).dot(up) - y0 * s;
      cuv.push(0.5 + (x * cr[0] + y * cr[1]) / W, 0.5 + (x * cu[0] + y * cu[1]) / H);
    }
    for (let i = 0; i < d.P.length; i++) cidx.push(0, 1 + i, 1 + ((i + 1) % d.P.length));
    const cgeo = new BufferGeometry();
    cgeo.setAttribute('position', new Float32BufferAttribute(cpos, 3));
    cgeo.setAttribute('uv', new Float32BufferAttribute(cuv, 2));
    cgeo.setIndex(cidx);
    const cardMesh = new Mesh(cgeo, cardMaterial(color));
    cardMesh.visible = false;
    g.add(cardMesh);
    const cardAt = d.c
      .clone()
      .add(right.clone().multiplyScalar(x0 * s))
      .add(up.clone().multiplyScalar(y0 * s))
      .add(d.n.clone().multiplyScalar(LIFT));
    return { ...d, g, mesh, cardMesh, out, cardUp, cardAt, cardH: H, lift: 0, liftTo: 0, shown: 1, card: null };
  });
  const byDay = (day: number) => panes[day - 1];

  // ---------- the node: day 25, a star at the heart ----------
  const nodeMat = new MeshBasicMaterial({ color: NODE.clone() });
  const node = new Mesh(new SphereGeometry(0.028, 24, 16), nodeMat);
  node.position.copy(AV);
  body.add(node);
  // A larger, invisible target, so the small light is easy to tap.
  const nodeHit = new Mesh(new SphereGeometry(0.2, 12, 8), new MeshBasicMaterial({ visible: false }));
  nodeHit.position.copy(AV);
  body.add(nodeHit);
  // The star around it, twice: over the glass (closed) and among the cards (open). See THROUGH.
  const glowMap = glowTexture();
  const raysMap = raysTexture();
  function star(depthTest: boolean, order: number, gain: readonly number[]) {
    const sprite = (map: CanvasTexture, color: Color, blending: Blending) => {
      const s = new Sprite(
        new SpriteMaterial({ map, color: color.clone(), blending, depthTest, depthWrite: false, transparent: true }),
      );
      s.position.copy(AV);
      s.renderOrder = order;
      body.add(s);
      return s;
    };
    const glow = sprite(glowMap, GLOW, AdditiveBlending);
    const rays = sprite(raysMap, RAYS, AdditiveBlending);
    const core = sprite(glowMap, CORE, AdditiveBlending);
    return { glow, rays, core, gain, all: [glow, rays, core] };
  }
  const stars = [star(false, 10, THROUGH), star(true, 0, AMONG)];
  const nodeLight = new PointLight(0xffd9a0, 1.2, 4, 1.5);
  nodeLight.position.copy(AV);
  body.add(nodeLight);

  // ---------- heartstrings: slack threads across the inside, from face to face ----------
  // One flat ribbon, always turned to the camera, drawn once per string. The GPU bends it from its two ends and
  // how it hangs, so turning the heart rebuilds nothing.
  const STEPS = 40;
  const ribbon = new InstancedBufferGeometry();
  const along: number[] = [];
  const weave: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    along.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i < STEPS) weave.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  ribbon.setAttribute('position', new Float32BufferAttribute(along, 3));
  ribbon.setIndex(weave);
  ribbon.instanceCount = STRINGS.length;
  const perString = (name: string) => {
    const attr = new InstancedBufferAttribute(new Float32Array(STRINGS.length * 3), 3);
    ribbon.setAttribute(name, attr);
    return attr;
  };
  const ends = [perString('aFrom'), perString('aTo')];
  const sags = perString('aSag');
  const stringMat = new ShaderMaterial({
    uniforms: { uColor: { value: STRING_DIM.clone() }, uR: { value: STRING_R } },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aFrom;
      attribute vec3 aTo;
      attribute vec3 aSag;
      uniform float uR;
      void main() {
        float t = position.x;
        vec4 p = modelViewMatrix * vec4(mix(aFrom, aTo, t) + aSag * (4.0 * t * (1.0 - t)), 1.0);
        vec3 run = mat3(modelViewMatrix) * (aTo - aFrom + aSag * (4.0 - 8.0 * t));
        vec3 side = cross(run, p.xyz);
        p.xyz += side * (position.y * uR * length(modelViewMatrix[0].xyz) / max(length(side), 1e-6));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const strings = new Mesh(ribbon, stringMat);
  strings.frustumCulled = false; // its real shape is only known to the GPU
  body.add(strings);
  /** Where a string meets its pane: on the glass, lifted with it when the heart opens. */
  const end = (p: Pane, open: number) => p.c.clone().add(p.n.clone().multiplyScalar(LIFT * open - 0.012)).add(p.out.clone().multiplyScalar(open * SPREAD * R));
  const shut = STRINGS.map(([a, b]) => [end(byDay(a), 0), end(byDay(b), 0)] as const);
  /** How long each string's straight line is, as the panes stand now. */
  const spans = STRINGS.map(() => 0);
  function restring(open: number) {
    STRINGS.forEach(([a, b], i) => {
      const from = end(byDay(a), open);
      const to = end(byDay(b), open);
      ends[0].setXYZ(i, from.x, from.y, from.z);
      ends[1].setXYZ(i, to.x, to.y, to.z);
      spans[i] = from.distanceTo(to);
    });
    for (const e of ends) e.needsUpdate = true;
    stringMat.uniforms.uColor.value.copy(STRING_DIM).lerp(STRING_GLOW, open);
  }
  const down = new Vector3();
  const hungAt = new Quaternion();
  let hungOpen = -1;
  /** Hangs the strings down the screen, however the heart is turned. Closed, they stay inside the glass. */
  function hang(open: number) {
    if (open === hungOpen && spin.quaternion.equals(hungAt)) return;
    hungOpen = open;
    hungAt.copy(spin.quaternion);
    down.set(0, -1, 0).applyQuaternion(hungAt.clone().invert());
    STRINGS.forEach(([, , slack], i) => {
      const [from, to] = shut[i];
      const want = sagOf(from.distanceTo(to), slack);
      const free = sagOf(spans[i], slack);
      const sag = open < 1 ? roomFor(days, from, to, down, want) * (1 - open) + free * open : free;
      sags.setXYZ(i, down.x * sag, down.y * sag, down.z * sag);
    });
    sags.needsUpdate = true;
  }

  /** Each pane's card, once it has started loading: settles when its picture has arrived. */
  const arrived = new Map<Pane, Promise<Texture>>();
  function loadCard(p: Pane) {
    if (!p.card) {
      let t!: Texture;
      arrived.set(p, new Promise((done, fail) => (t = loader.load(getDay(p.day).artUrl, done, undefined, fail))));
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      p.card = t;
      p.cardMesh.material.map = t;
      p.cardMesh.material.needsUpdate = true;
    }
    return arrived.get(p)!;
  }
  /** Every card at once, ahead of time, so the first opening has nothing left to fetch. */
  const loadCards = () => panes.map(loadCard);

  function setLift(p: Pane, v: number) {
    p.liftTo = v;
    if (v) loadCard(p);
  }

  let laidOut = -1;
  /** Floats the panes out to `open` (0 to 1, already eased). */
  function layout(open: number) {
    if (open === laidOut) return;
    for (const p of panes) p.g.position.copy(p.out).multiplyScalar(open * SPREAD * R);
    restring(open);
    hang(open);
    laidOut = open;
  }
  layout(0);

  /** Eases each pane's lift and dim, beats the light and hangs the strings. `away` is the day whose card is out of its pane. */
  let dimmed = 1;
  function tick(dt: number, time: number, open: number, focus: number | null, away: number | null) {
    hang(open);
    const k = 1 - Math.exp(-dt * 7);
    const beat = time % 1;
    const pulse =
      BEAT * (Math.exp(-((beat - 0.05) ** 2) / 0.002) + 0.6 * Math.exp(-((beat - 0.23) ** 2) / 0.002));
    dimmed += ((focus != null ? FOCUS_DIM : 1) - dimmed) * k;
    node.scale.setScalar(1 + 0.25 * pulse);
    nodeMat.color.copy(NODE).multiplyScalar((0.75 + 0.4 * pulse) * (0.4 + 0.6 * dimmed));
    const size = R * (0.85 + 0.2 * pulse);
    stars.forEach((st, i) => {
      const w = (i === 0 ? 1 - open : open) * dimmed;
      const [gg, gr, gc] = st.gain;
      for (const s of st.all) s.visible = w > 0.002;
      st.glow.scale.setScalar(GLOW_SIZE * size);
      st.glow.material.color.copy(GLOW).multiplyScalar((0.75 + 0.35 * pulse) * gg * w);
      st.rays.scale.setScalar(RAYS_SIZE * R * (0.9 + 0.25 * pulse));
      st.rays.material.color.copy(RAYS).multiplyScalar((0.8 + 0.4 * pulse) * gr * w);
      st.core.scale.setScalar(CORE_SIZE * R * (1 + 0.3 * pulse));
      st.core.material.color.copy(CORE).multiplyScalar((0.9 + 0.4 * pulse) * gc * w);
    });
    nodeLight.intensity = (1 + 0.8 * pulse) * dimmed;
    const anyLift = panes.some((p) => p.liftTo);
    for (const p of panes) {
      p.lift += (p.liftTo - p.lift) * (1 - Math.exp(-dt * 6));
      const u = p.mesh.material.userData.u;
      u.uLift.value = p.lift;
      p.mesh.material.roughness = 0.14 * (1 - p.lift);
      p.mesh.material.thickness = 0.12 * (1 - 0.8 * p.lift);
      const dim = (focus != null && focus !== p.day) || (open < 0.5 && anyLift && !p.liftTo) ? 0.45 : 1;
      u.uDim.value += (dim - u.uDim.value) * k;
      p.shown = p.day === away ? 0 : p.shown + (1 - p.shown) * (1 - Math.exp(-dt * CARD_FADE_IN));
      p.cardMesh.visible = p.lift > 0.5 && !!p.card?.image && p.day !== away;
      p.cardMesh.position.copy(p.n).multiplyScalar(LIFT * p.lift - 0.012);
      p.cardMesh.material.color.setScalar(Math.min(1, (p.lift - 0.5) * 2.2) * p.shown);
    }
  }

  function dispose() {
    root.traverse((o) => {
      if (o instanceof Mesh || o instanceof Sprite) {
        o.geometry.dispose();
        (o.material as { dispose(): void }).dispose();
      }
    });
    for (const p of panes) p.card?.dispose();
    glowMap.dispose();
    raysMap.dispose();
  }

  return { root, spin, body, panes, byDay, node, nodeHit, setLift, loadCards, layout, tick, dispose };
}
