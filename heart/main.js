// The day-25 heart (its own page for now, at /heart/): a heart cut like a gemstone, 24 flat panes of glass, one per day.
// Drag to turn it; it turns freely, or with Lock on, letting go settles on the nearest day. Tap a day to focus it, or hold one: the pane lifts and
// that day's card shows sharp through clear glass. "Open the heart" floats the panes apart around the node;
// the node then opens a letter (day 25).
// Query params for stills: pose=front|three|side|back|top, focus=N, hold=N, open=1, letter=1, labels=1, strings=0
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import heart from './heart.json';

// The day cards, bundled by Vite so they're served from the right place under any base path.
const ART = import.meta.glob('../content/art/*.webp', { eager: true, query: '?url', import: 'default' });

const q = new URLSearchParams(location.search);
const labels = q.has('labels');
const showStrings = q.get('strings') !== '0';
const $ = (id) => document.getElementById(id);
const cap = $('cap');
const CARD_ASPECT = 527 / 300;
// Faces that narrow to the heart's point clip the bottom of a centered card, where its title is: those cards sit higher,
// by this share of the card's height.
const CARD_RAISE = { 7: 0.1, 8: 0.1, 17: 0.1, 18: 0.1 };
const CARD_ZOOM = 1.2; // the card is grown this much past the largest that fits: its corners are trimmed, its middle fills the pane
// How much of its color a pane keeps when it lifts to show a card: little, so the card reads clearly from the front.
const FRONT_TINT = 0.3;
// Seen from behind, a card shows the same picture as if through its pane's colored glass: this much of the picture
// shows, the rest is the pane's color, softened a little. The near side of the open heart reads bright, the far side deep.
const BACK_SHOW = 0.35;
const LIFT = 0.12; // how far a focused pane comes forward
const GROW = 0.1; // and how much larger it gets, to cover the gap it leaves
const OPEN_S = 0.6; // seconds to open or close
const SPREAD = 0.62; // how far panes float out when the heart opens, in heart radii

let seed = 20261225;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const v3 = (a) => new THREE.Vector3(...a);

const days = heart.days.map((d) => ({ ...d, n: v3(d.normal), c: v3(d.centroid), P: d.polygon.map(v3) }));
const AV = v3(heart.avNode);
const UP = v3(heart.up);
// The heart turns about the AV node, so the light at its center stays put however it's turned.
const center = AV.clone();
const R = Math.max(...days.flatMap((d) => d.P.map((p) => p.distanceTo(center))));

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.18;

scene.add(
  new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        void main(){
          vec3 d = normalize(vP);
          vec3 c = mix(vec3(0.012,0.016,0.05), vec3(0.06,0.04,0.13), smoothstep(-0.6, 0.8, d.y));
          c += vec3(0.09, 0.05, 0.14) * pow(max(0.0, -d.z), 30.0);
          vec3 g = floor(d * 260.0);
          gl_FragColor = vec4(c + step(0.9975, h(g)) * vec3(0.7,0.75,0.9) * h(g+1.0), 1.0);
        }`,
    }),
  ),
);
scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x20152a, 0.6));
const key = new THREE.DirectionalLight(0xfff1dd, 2.0);
key.position.set(2.5, 3, 4);
scene.add(key);

const heartGroup = new THREE.Group();
scene.add(heartGroup);
const body = new THREE.Group();
body.position.copy(center).multiplyScalar(-1);
heartGroup.add(body);

// ---------- card art ----------
const loader = new THREE.TextureLoader();
function cardFor(day) {
  const t = loader.load(ART[`../content/art/${String(day).padStart(2, '0')}.webp`]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Where a card sits in a convex polygon: centered on the polygon's area centroid, so the margin is shared out evenly,
 * at the angle that gives it the most room, and as wide (w) as fits there before CARD_ZOOM.
 */
function fitCard(P) {
  const n = P.length;
  const cross = (i) => P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1];
  let A = 0, x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const k = cross(i);
    A += k;
    x += (P[i][0] + P[(i + 1) % n][0]) * k;
    y += (P[i][1] + P[(i + 1) % n][1]) * k;
  }
  x /= 3 * A;
  y /= 3 * A;
  const inside = (px, py) => P.every((p, i) => {
    const q = P[(i + 1) % n];
    return Math.sign(A) * ((q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0])) >= 0;
  });
  let best = { w: 0, x, y, th: 0, score: 0 };
  for (let a = -90; a < 90; a += 2) {
    const th = (a * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
    let lo = 0, hi = 4;
    for (let k = 0; k < 22; k++) {
      const w = (lo + hi) / 2, h = w * CARD_ASPECT;
      const ok = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([u, v]) => inside(x + (u * w * c) / 2 - (v * h * sn) / 2, y + (u * w * sn) / 2 + (v * h * c) / 2));
      if (ok) lo = w;
      else hi = w;
    }
    // Angles near upright are preferred a little, so a card only turns when that buys real room.
    const score = lo * (1 - 0.0008 * Math.abs(a));
    if (score > best.score) best = { w: lo, x, y, th, score };
  }
  return best;
}
/**
 * The card: its art inside the card, and nothing past its edges, so the lifted pane in front shows through there as
 * clear glass in its own tint. (It stays opaque, not blended: the glass only refracts opaque things behind it.)
 */
function cardMaterial(tint) {
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: tint };
    sh.fragmentShader = `uniform vec3 uTint;
` + sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
         vec2 e = step(vec2(0.0), vMapUv) * step(vMapUv, vec2(1.0));
         vec4 texel = texture2D(map, clamp(vMapUv, 0.0, 1.0));
         if (texel.a * e.x * e.y < 0.5) discard; // past the card's edges, and its rounded corners
         if (!gl_FrontFacing) {
           // From behind: the same picture, softened, mostly the pane's color.
           vec2 uv = clamp(vMapUv, 0.0, 1.0), o = vec2(0.006, 0.0035);
           vec3 soft = (texel.rgb + texture2D(map, uv + o).rgb + texture2D(map, uv - o).rgb
                      + texture2D(map, uv + vec2(o.x, -o.y)).rgb + texture2D(map, uv - vec2(o.x, -o.y)).rgb) / 5.0;
           texel.rgb = mix(uTint, soft, ${BACK_SHOW.toFixed(3)});
         }
         diffuseColor.rgb *= texel.rgb;
       #endif`,
    );
  };
  return m;
}
// ---------- glass ----------
/** A pane of glass for day d. When lifted it moves out by LIFT, grows by GROW, and keeps FRONT_TINT of its color. */
function glassMaterial(d) {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transmission: 1,
    thickness: 0.12,
    ior: 1.52,
    roughness: 0.14,
    metalness: 0,
    specularIntensity: 1,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    side: THREE.DoubleSide,
  });
  m.userData.u = { uLift: { value: 0 }, uDim: { value: 1 }, uDayN: { value: d.n }, uDayC: { value: d.c }, uGrow: { value: GROW }, uLiftBy: { value: LIFT }, uTint: { value: FRONT_TINT } };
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
         gl_FragColor.rgb = mix(gl_FragColor.rgb * uDim, vec3(0.04, 0.035, 0.03), lead * 0.45);`,
      );
  };
  return m;
}

// ---------- colors ----------
// Ten colors pulled from photos of real stained glass (docs/heart-design.md, 4), brightened a little since the glass
// shader darkens what it shows. Warm glass leads, as in the photos; violet and magenta are accents. Faces that share an
// edge should differ clearly in lightness and never repeat a color; a short seeded search picks the arrangement, so it
// comes out the same every time.
const GLASS = [
  ['#e0352a', 3], // ruby
  ['#e8761f', 3], // orange
  ['#f2a422', 3], // amber
  ['#d8cc2a', 2], // olive gold
  ['#9ccc24', 2], // lime
  ['#18c896', 2], // emerald
  ['#18b0cc', 2], // turquoise
  ['#1a7ee6', 3], // blue
  ['#3a2ed0', 2], // cobalt
  ['#d42e6c', 2], // magenta
];
// Pastel and bright: each photo hue at 70% saturation (at most) and 64% lightness.
const PALETTE = GLASS.map(([h]) => {
  const c = new THREE.Color(h), hsl = c.getHSL({});
  return c.setHSL(hsl.h, Math.min(hsl.s, 0.7), 0.64);
});
const START = GLASS.flatMap(([, k], i) => Array(k).fill(i)); // 24 slots, each color its share
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; // linear light, so the gap reads as lightness
const hueOf = (c) => c.getHSL({}).h;
const adjacent = days.map((a) => days.flatMap((b, j) => (a !== b && a.P.filter((p) => b.P.some((q) => p.distanceTo(q) < 1e-4)).length >= 2 ? [j] : [])));
function pairCost(a, b) {
  if (a === b) return 100;
  const dl = Math.abs(lum(PALETTE[a]) - lum(PALETTE[b]));
  let dh = Math.abs(hueOf(PALETTE[a]) - hueOf(PALETTE[b]));
  dh = Math.min(dh, 1 - dh);
  return Math.max(0, 0.15 - dl) * 60 + (dh < 0.06 ? 4 : 0);
}
const colorOf = (() => {
  let pick = START.slice();
  const total = (x) => adjacent.reduce((t, js, i) => t + js.reduce((u, j) => u + pairCost(x[i], x[j]), 0), 0);
  let cost = total(pick);
  for (let it = 0; it < 40000; it++) {
    const i = Math.floor(rnd() * 24), j = Math.floor(rnd() * 24);
    if (pick[i] === pick[j]) continue;
    [pick[i], pick[j]] = [pick[j], pick[i]];
    const c = total(pick), temp = 2 * (1 - it / 40000);
    if (c <= cost || rnd() < Math.exp((cost - c) / Math.max(temp, 1e-3))) cost = c;
    else [pick[i], pick[j]] = [pick[j], pick[i]];
  }
  return pick.map((k) => PALETTE[k]);
})();

const patches = days.map((d) => {
  const color = colorOf[d.day - 1];
  const pos = [], col = [], mid = [], nrm = [];
  for (let k = 0; k < d.P.length; k++) {
    for (const [p, m] of [[d.c, 1], [d.P[k], 0], [d.P[(k + 1) % d.P.length], 0]]) {
      pos.push(p.x, p.y, p.z);
      col.push(color.r, color.g, color.b);
      mid.push(m);
      nrm.push(d.n.x, d.n.y, d.n.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 1));
  geo.computeBoundingSphere();
  const g = new THREE.Group();
  body.add(g);
  const mesh = new THREE.Mesh(geo, glassMaterial(d));
  mesh.userData.day = d.day;
  g.add(mesh);
  // Straight out from the node. (Leaning along the pane's normal sent the two faces beside the cleft, which face each
  // other, flying through one another.)
  // Straight out from the node: the gap between the front and back halves then matches the gaps between neighbors on
  // the same side.
  const out = d.c.clone().sub(AV).normalize();

  // The day's card, waiting just behind where the lifted pane will be: centered in the pane, turned to where it has the
  // most room, and zoomed past the largest that fits so its corners are trimmed. Past the card the pane stays glass.
  const up = UP.clone().sub(d.n.clone().multiplyScalar(UP.dot(d.n)));
  if (up.lengthSq() < 1e-6) up.set(0, 0, 1);
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, d.n);
  const p2 = d.P.map((p) => [p.clone().sub(d.c).dot(right), p.clone().sub(d.c).dot(up)]);
  const fit = fitCard(p2);
  const s = 1 + GROW;
  const W = fit.w * CARD_ZOOM * s, H = W * CARD_ASPECT;
  const cr = [Math.cos(fit.th), Math.sin(fit.th)], cu = [-Math.sin(fit.th), Math.cos(fit.th)];
  // The card's up, in the heart: focusing the day turns the heart so this points up the screen.
  const cardUp = right.clone().multiplyScalar(cu[0]).add(up.clone().multiplyScalar(cu[1])).normalize();
  const raise = (CARD_RAISE[d.day] ?? 0) * H;
  fit.x += (cu[0] * raise) / s;
  fit.y += (cu[1] * raise) / s;
  const cpos = [], cuv = [], cidx = [];
  for (const p of [d.c.clone(), ...d.P.map((p) => d.c.clone().add(p.clone().sub(d.c).multiplyScalar(s)))]) {
    cpos.push(...p.toArray());
    const x = p.clone().sub(d.c).dot(right) - fit.x * s, y = p.clone().sub(d.c).dot(up) - fit.y * s;
    cuv.push(0.5 + (x * cr[0] + y * cr[1]) / W, 0.5 + (x * cu[0] + y * cu[1]) / H);
  }
  for (let i = 0; i < d.P.length; i++) cidx.push(0, 1 + i, 1 + ((i + 1) % d.P.length));
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
  cgeo.setAttribute('uv', new THREE.Float32BufferAttribute(cuv, 2));
  cgeo.setIndex(cidx);
  const cardMesh = new THREE.Mesh(cgeo, cardMaterial(colorOf[d.day - 1]));
  cardMesh.visible = false;
  g.add(cardMesh);
  return { d, g, mesh, cardMesh, out, cardUp, lift: 0, liftTo: 0, card: null };
});
const byDay = (day) => patches.find((p) => p.d.day === day);
/** A pane's lift when nothing holds it: open, every pane is lifted and shows its card; closed, none is. */
const rest = () => (state.openTo ? 1 : 0);
function setLift(p, v, now = false) {
  p.liftTo = v;
  if (v && !p.card) {
    p.card = cardFor(p.d.day);
    p.cardMesh.material.map = p.card;
    p.cardMesh.material.needsUpdate = true;
  }
  if (now) p.lift = v;
}

// ---------- the AV node: day 25, a letter ----------
const nodeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.85) });
const node = new THREE.Mesh(new THREE.SphereGeometry(0.028, 24, 16), nodeMat);
node.position.copy(AV);
body.add(node);
// A larger, invisible target, so the small light is easy to tap.
const nodeHit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
nodeHit.position.copy(AV);
body.add(nodeHit);
const nodeLight = new THREE.PointLight(0xffb070, 1.4, 4, 1.5);
nodeLight.position.copy(AV);
body.add(nodeLight);

// ---------- heartstrings ----------
const ties = [];
while (ties.length < 12) {
  const a = 1 + Math.floor(rnd() * 24), b = 1 + Math.floor(rnd() * 24);
  if (a === b || Math.abs(a - b) < 3 || ties.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) continue;
  ties.push([a, b]);
}
const stringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.3, 0.5) });
const strings = showStrings ? ties.map(() => body.add(new THREE.Mesh(new THREE.BufferGeometry(), stringMat)).children.at(-1)) : [];
const inside = (p) => p.d.c.clone().sub(p.d.n.clone().multiplyScalar(0.06)).add(p.g.position);
const threads = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8a7050, transparent: true, opacity: 0 }));
body.add(threads);
function restring() {
  ties.forEach(([a, b], i) => {
    if (!strings[i]) return;
    const pa = inside(byDay(a)), pb = inside(byDay(b));
    const curve = new THREE.QuadraticBezierCurve3(pa, pa.clone().add(pb).multiplyScalar(0.5).lerp(AV, 0.6), pb);
    strings[i].geometry.dispose();
    strings[i].geometry = new THREE.TubeGeometry(curve, 40, 0.007, 6, false);
  });
  threads.geometry.dispose();
  threads.geometry = new THREE.BufferGeometry().setFromPoints(patches.flatMap((p) => [AV, inside(p)]));
}
restring();

if (labels) {
  for (const p of patches) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const x = c.getContext('2d');
    x.font = '600 56px Georgia';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineWidth = 7;
    x.strokeStyle = 'rgba(20,14,8,0.85)';
    x.strokeText(String(p.d.day), 48, 50);
    x.fillStyle = '#fbe9c2';
    x.fillText(String(p.d.day), 48, 50);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    sp.scale.setScalar(0.14);
    sp.position.copy(p.d.c).add(p.d.n.clone().multiplyScalar(0.04));
    sp.renderOrder = 6;
    p.g.add(sp);
  }
}

// ---------- turning ----------
const Z = new THREE.Vector3(0, 0, 1);
/** The heart's turn that puts a day's pane square to the camera, heart-up as near screen-up as it goes. */
function anchor(n, up = UP) {
  const q1 = new THREE.Quaternion().setFromUnitVectors(n.clone().normalize(), Z);
  const u = up.clone().applyQuaternion(q1);
  return new THREE.Quaternion().setFromAxisAngle(Z, Math.atan2(u.x, u.y)).multiply(q1);
}
const poses = {
  front: new THREE.Euler(0.12, 0, 0),
  three: new THREE.Euler(0.25, -0.6, 0.05),
  side: new THREE.Euler(0.05, 1.3, 0),
  back: new THREE.Euler(0.1, Math.PI, 0),
  top: new THREE.Euler(1.0, 0.2, 0),
};
const FAR = R * 4.4;
const state = {
  q: new THREE.Quaternion().setFromEuler(poses[q.get('pose')] ?? poses.front),
  target: null,
  spin: new THREE.Vector3(),
  focus: null,
  dist: FAR,
  distTo: FAR,
  shift: new THREE.Vector3(),
  shiftTo: new THREE.Vector3(),
  open: 0,
  openTo: 0,
  lastOpen: -1,
  lockOn: q.get('lock') === '1', // off: turn freely; on: letting go settles on the nearest day
  coast: null,
  seen: new Set(), // days focused or held, for the hints
};
const nearestDay = (rot) => {
  let best = null, bestDot = -2;
  for (const p of patches) {
    const dt = p.d.n.clone().applyQuaternion(rot).z;
    if (dt > bestDot) [best, bestDot] = [p, dt];
  }
  return best;
};
function shiftFor(p, rot) {
  const c = p.d.c.clone().add(p.out.clone().multiplyScalar(state.openTo * SPREAD * R)).sub(center).applyQuaternion(rot);
  return new THREE.Vector3(-c.x, -c.y, 0);
}
const far = () => FAR * (1 + 0.75 * state.openTo);
function focusOn(p) {
  if (state.focus && state.focus !== p) setLift(state.focus, rest());
  state.focus = p;
  state.target = anchor(p.d.n, p.cardUp); // turned so the day's card reads upright
  state.shiftTo = shiftFor(p, state.target);
  state.distTo = R * 3.0;
  setLift(p, 1);
  state.seen.add(p.d.day);
  say(`Day ${p.d.day}`, 'Tap again to open · drag or tap outside to let go');
}
function unfocus() {
  if (state.focus) setLift(state.focus, rest());
  state.focus = null;
  state.shiftTo.set(0, 0, 0);
  state.distTo = far();
  say('', '');
}
function say(title, small) {
  cap.innerHTML = title || small ? `${title}<small>${small}</small>` : '';
}

// ---------- opening the heart ----------
const openBtn = $('open');
function setOpen(v) {
  state.openTo = v ? 1 : 0;
  if (state.focus) unfocus();
  // Opening shows all the cards: each pane lifts, turns clear, and its day's card appears behind it.
  for (const p of patches) setLift(p, state.openTo);
  state.distTo = far();
  openBtn.setAttribute('aria-pressed', String(!!v));
  openBtn.querySelector('span').textContent = v ? 'Close the heart' : 'Open the heart';
  openBtn.classList.remove('nudge');
  hint.dismiss();
  if (v) setTimeout(() => state.openTo && !letterOpen() && say('', 'Something glows at the center. Tap the light.'), 1400);
  else say('', '');
}
openBtn.addEventListener('click', () => setOpen(!state.openTo));

// Lock on: off, the heart turns freely and stays where you leave it; on, letting go settles on the nearest day.
const lockBtn = document.getElementById('lock');
function setLock(v) {
  state.lockOn = v;
  lockBtn.setAttribute('aria-pressed', String(v));
  if (v && !state.focus) {
    state.coast = null;
    state.target = anchor(nearestDay(state.q).d.n);
  }
  if (!v && !state.focus) state.target = null;
}
lockBtn.addEventListener('click', () => setLock(!state.lockOn));

// Home: back to the heart's home pose, upright and facing you, from wherever it's been turned or focused.
const HOME = new THREE.Quaternion().setFromEuler(poses.front);
document.getElementById('home').addEventListener('click', () => {
  unfocus();
  state.coast = null;
  state.target = HOME.clone();
});
lockBtn.setAttribute('aria-pressed', String(state.lockOn));

// ---------- hints toward the letter ----------
// 1. While closed, the light shows faintly through the glass and pulses.
// 2. After a few days have been looked at (or 25 s), a note suggests opening the heart and the button glows.
// 3. Once open, the caption says to tap the light.
const hint = (() => {
  const box = $('hint');
  let shown = false, done = false;
  const show = () => {
    if (shown || done || state.openTo) return;
    shown = true;
    box.classList.add('on');
    openBtn.classList.add('nudge');
  };
  setTimeout(show, 25000);
  return {
    check: () => state.seen.size >= 3 && show(),
    dismiss: () => {
      done = true;
      box.classList.remove('on');
    },
  };
})();

// ---------- the letter ----------
const letter = $('letter');
const letterOpen = () => letter.classList.contains('on');
function openLetter() {
  letter.classList.add('on');
  say('', '');
}
$('letter-close').addEventListener('click', () => letter.classList.remove('on'));

// Stills from the address.
if (q.get('open')) {
  state.open = state.openTo = 1;
  state.dist = state.distTo = far();
  for (const p of patches) setLift(p, 1, true);
  openBtn.setAttribute('aria-pressed', 'true');
  openBtn.querySelector('span').textContent = 'Close the heart';
}
if (q.get('focus')) {
  const p = byDay(Number(q.get('focus')));
  focusOn(p);
  state.q.copy(state.target);
  state.shift.copy(state.shiftTo);
  state.dist = state.distTo;
  p.lift = 1;
}
if (q.get('hold')) {
  const p = byDay(Number(q.get('hold')));
  state.q.copy(anchor(p.d.n));
  setLift(p, 1, true);
}
if (q.get('letter')) openLetter();
if (q.get('hint')) setTimeout(() => (state.seen = new Set([1, 2, 3]), hint.check()), 300);

// ---------- pointer ----------
const ray = new THREE.Raycaster();
function under(e) {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  // Open, the light can be tapped through the gaps; closed, the glass is in the way.
  if (state.open > 0.6 && ray.intersectObject(nodeHit).length) return 'node';
  const hits = ray.intersectObjects(patches.map((p) => p.mesh));
  return hits.length ? byDay(hits[0].object.userData.day) : null;
}
let press = null;
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  el.setPointerCapture(e.pointerId);
  const p = under(e);
  press = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false, held: null, hit: p };
  state.spin.set(0, 0, 0);
  state.coast = null;
  press.timer = setTimeout(() => {
    if (press && !press.moved && p && p !== 'node') {
      press.held = p;
      setLift(p, 1);
      state.seen.add(p.d.day);
      say(`Day ${p.d.day}`, 'Let go to put it back');
    }
  }, 350);
});
el.addEventListener('pointermove', (e) => {
  if (!press) return;
  const dx = e.clientX - press.lx, dy = e.clientY - press.ly;
  if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
  if (!press.moved) {
    press.moved = true;
    clearTimeout(press.timer);
    if (press.held) {
      setLift(press.held, rest());
      press.held = null;
    }
    if (state.focus) unfocus();
    state.target = null;
  }
  const k = 0.0085;
  if (dx || dy) state.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dy, dx, 0).normalize(), Math.hypot(dx, dy) * k));
  const dt = Math.max(1, performance.now() - (press.lt ?? press.t)) / 1000;
  state.spin.lerp(new THREE.Vector3(dy * k, dx * k, 0).divideScalar(dt), 0.5);
  press.lx = e.clientX;
  press.ly = e.clientY;
  press.lt = performance.now();
});
el.addEventListener('pointerup', () => {
  if (!press) return;
  clearTimeout(press.timer);
  const p = press;
  press = null;
  if (p.held) {
    setLift(p.held, rest());
    say('', '');
    hint.check();
    return;
  }
  if (!p.moved) {
    if (p.hit === 'node') return openLetter();
    if (!p.hit) return unfocus();
    if (state.focus === p.hit) return say(`Day ${p.hit.d.day}`, '(would open the card here)');
    focusOn(p.hit);
    hint.check();
    return;
  }
  if (!state.lockOn) {
    // Free: the heart keeps the spin you gave it and slows to a stop wherever it is.
    state.coast = state.spin.clone().clampLength(0, 9);
    state.spin.set(0, 0, 0);
    return;
  }
  const w = state.spin.clone().multiplyScalar(0.25);
  const ang = Math.min(w.length(), 2.1);
  const ahead = ang > 1e-4 ? new THREE.Quaternion().setFromAxisAngle(w.normalize(), ang).multiply(state.q) : state.q.clone();
  state.target = anchor(nearestDay(ahead).d.n);
  state.spin.set(0, 0, 0);
});

// ---------- frame ----------
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, camera));
composer.addPass(
  new EffectPass(
    camera,
    new BloomEffect({ intensity: 0.9, luminanceThreshold: 0.95, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.6 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
  ),
);
const ease = (t) => 1 - (1 - t) ** 3; // fast out, gentle landing: a pop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-dt * 7);
  if (state.target) state.q.slerp(state.target, k);
  if (state.coast) {
    const a = state.coast.length() * dt;
    if (a > 1e-5) state.q.premultiply(new THREE.Quaternion().setFromAxisAngle(state.coast.clone().normalize(), a));
    state.coast.multiplyScalar(Math.exp(-dt * 2.2));
    if (state.coast.length() < 0.02) state.coast = null;
  }
  state.dist += (state.distTo - state.dist) * k;
  state.shift.lerp(state.shiftTo, k);
  heartGroup.quaternion.copy(state.q);
  heartGroup.position.copy(state.shift);
  camera.position.set(0, 0.02, state.dist);
  camera.lookAt(0, 0.02, 0);

  // Opening: every pane bursts out together.
  state.open += Math.sign(state.openTo - state.open) * Math.min(Math.abs(state.openTo - state.open), dt / OPEN_S);
  if (state.open !== state.lastOpen) {
    const t = ease(state.open);
    for (const p of patches) p.g.position.copy(p.out).multiplyScalar(t * SPREAD * R);
    restring();
    threads.material.opacity = 0.5 * state.open;
    state.lastOpen = state.open;
  }

  // The light pulses like a heartbeat, lub-dub, and grows when the heart is open.
  const beat = (now / 1000) % 1;
  const pulse = Math.exp(-((beat - 0.05) ** 2) / 0.002) + 0.6 * Math.exp(-((beat - 0.23) ** 2) / 0.002);
  node.scale.setScalar((1 + 0.25 * pulse) * (1 + 0.6 * state.open));
  nodeMat.color.setRGB(2.6, 1.7, 0.85).multiplyScalar(0.7 + 0.5 * pulse);

  const anyLift = patches.some((p) => p.liftTo);
  for (const p of patches) {
    p.lift += (p.liftTo - p.lift) * (1 - Math.exp(-dt * 6));
    const u = p.mesh.material.userData.u;
    u.uLift.value = p.lift;
    p.mesh.material.roughness = 0.14 * (1 - p.lift);
    p.mesh.material.thickness = 0.12 * (1 - 0.8 * p.lift);
    const dim = (state.focus && state.focus !== p) || (!state.openTo && anyLift && !p.liftTo) ? 0.45 : 1;
    u.uDim.value += (dim - u.uDim.value) * k;
    p.cardMesh.visible = p.lift > 0.5 && !!p.card?.image;
    p.cardMesh.position.copy(p.d.n).multiplyScalar(LIFT * p.lift - 0.012);
    p.cardMesh.material.color.setScalar(Math.min(1, (p.lift - 0.5) * 2.2));
  }
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
