// Draws day 25's card, The Heart, as vector art: content/art/25.svg. Days 1–24 are tarot scans (see
// import-cards.mjs). All text is outlined from Fraunces, so the file needs no fonts.
//   node scripts/make-deck.mjs             the card
//   node scripts/make-deck.mjs --options   also the alternative designs, to docs/card-25-options/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';

const require = createRequire(import.meta.url);
const fontFile = require.resolve('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2');
const ttf = Uint8Array.from(await wawoff2.decompress(readFileSync(fontFile)));
const font = opentype.parse(ttf.buffer);

const GOLD = '#F4CF7C';
const PALE = '#FFF3D6';
const NAVY = '#070B1F';
const W = 1000;
/** The tarot scans' shape, 300:527. */
const H = Math.round((W * 527) / 300);
/** The emblems are drawn for a 1400-high card and moved down by DY to sit in the arch. */
const DY = Math.round((H - 1400) / 2);
const CX = 500;
/** The emblem's middle, before DY. */
const CY = 790;
/** The stained glass of the heart in the sky (src/scene/heart/model.ts COLORS), for The Gem. */
const GLASS = ['#f2caa7', '#f2eba7', '#c4f2a7', '#a7f2c8', '#a7e4f2', '#a7bdf2', '#c3a7f2', '#eaa7f2', '#f2a7c4', '#f2a7a7'];

// ---------- small helpers ----------
const f = (n) => +n.toFixed(1);
const pt = (p) => `${f(p[0])} ${f(p[1])}`;
/** A point at distance r from (cx, cy), at angle a clockwise from straight up. */
const polar = (cx, cy, r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const poly = (pts, close = true) => `M${pts.map(pt).join('L')}${close ? 'Z' : ''}`;
const line = (a, b) => `M${pt(a)}L${pt(b)}`;
const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
const starPath = (cx, cy, n, outer, inner, phase = 0) =>
  poly(Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? inner : outer, phase + (i * Math.PI) / n)));
const sample = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
/** A sparkle: four long points. */
const twinkle = (cx, cy, r) => starPath(cx, cy, 4, r, r * 0.22);
/** A snowflake: six arms, each with a pair of small branches. */
const snowflake = (cx, cy, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i * TAU) / 6;
    const tip = polar(cx, cy, r, a);
    const mid = polar(cx, cy, r * 0.55, a);
    return line([cx, cy], tip) + line(mid, polar(mid[0], mid[1], r * 0.32, a - 0.8)) + line(mid, polar(mid[0], mid[1], r * 0.32, a + 0.8));
  }).join('');

/** Drawing styles: stroked in gold, filled, or both. */
const S = {
  line: (d, w = 7, c = GOLD, extra = '') =>
    `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`,
  fill: (d, c = GOLD, extra = '') => `<path d="${d}" fill="${c}"${extra}/>`,
  both: (d, fillC, w = 7, c = GOLD) =>
    `<path d="${d}" fill="${fillC}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
};

// ---------- outlined text ----------
function text(str, x, y, size, { tracking = 0, anchor = 'middle', color = GOLD } = {}) {
  const scale = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(str);
  const track = tracking * size;
  let width = 0;
  for (const g of glyphs) width += g.advanceWidth * scale + track;
  width -= track;
  let pen = anchor === 'middle' ? x - width / 2 : x;
  let d = '';
  for (const g of glyphs) {
    // Format the commands here: toPathData() in opentype.js 2.0.0 prints NaN for some values.
    for (const c of g.getPath(pen, y, size).commands) {
      if (c.type === 'Z') d += 'Z';
      else if (c.type === 'Q') d += `Q${f(c.x1)} ${f(c.y1)} ${f(c.x)} ${f(c.y)}`;
      else if (c.type === 'C') d += `C${f(c.x1)} ${f(c.y1)} ${f(c.x2)} ${f(c.y2)} ${f(c.x)} ${f(c.y)}`;
      else d += `${c.type}${f(c.x)} ${f(c.y)}`;
    }
    pen += g.advanceWidth * scale + track;
  }
  return { svg: `<path d="${d}" fill="${color}"/>`, width };
}

// ---------- the heart shape ----------
/**
 * The classic heart curve, as points. Its own coordinates run from about y -17 (the point) to 12 (the top of
 * the lobes); `s` scales it, and (cx, cy) is its visual middle, so hearts of any size nest evenly.
 */
const heartPoints = (cx, cy, s, n = 160) =>
  sample(n, (t) => {
    const u = t * TAU;
    const x = 16 * Math.sin(u) ** 3;
    const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u);
    return [cx + x * s, cy - (y + 2.5) * s];
  });
const heartPath = (cx, cy, s) => poly(heartPoints(cx, cy, s));

/**
 * The heart's outline moved inward by d everywhere, so a line drawn along it keeps an even distance from the
 * edge, the cleft included (a plain smaller heart crowds the cleft). Built on the left half and mirrored.
 */
function insetHeart(cx, cy, s, d) {
  const marks = alongHeart(cx, cy, s, 600);
  const moved = marks.filter(({ share }) => share >= 0.5).map(({ p, a }) => polar(p[0], p[1], -d, a));
  // Keep the run left of the middle, ending each end exactly on the middle line, where its mirror meets it.
  const left = [];
  for (let i = 0; i < moved.length; i++) {
    const [x, y] = moved[i];
    const prev = moved[i - 1];
    if (prev && (prev[0] <= cx) !== (x <= cx)) {
      const t = (cx - prev[0]) / (x - prev[0]);
      left.push([cx, prev[1] + (y - prev[1]) * t]);
    }
    if (x <= cx) left.push([x, y]);
  }
  const right = left.map(([x, y]) => [2 * cx - x, y]).reverse();
  return poly([...right, ...left]);
}

/**
 * Points spaced evenly along the heart's outline, each with the outward direction square to the outline
 * there (as an angle, like polar's), so rays can stand straight off it.
 */
function alongHeart(cx, cy, s, count) {
  const pts = heartPoints(cx, cy, s, 4000);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const out = [];
  let j = 1;
  for (let k = 0; k < count; k++) {
    const want = (k * total) / count;
    while (len[j] < want) j++;
    const [x0, y0] = pts[j - 1];
    const [x1, y1] = pts[j];
    const t = (want - len[j - 1]) / (len[j] - len[j - 1] || 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    // The curve runs clockwise on screen; outward is the tangent turned a quarter to the left.
    const tx = x1 - x0;
    const ty = y1 - y0;
    let nx = ty;
    let ny = -tx;
    if (nx * (x - cx) + ny * (y - cy) < 0) [nx, ny] = [-nx, -ny];
    out.push({ p: [x, y], a: Math.atan2(nx, -ny), share: want / total });
  }
  return out;
}

/** A lily seen face on: six pointed petals with a vein each, and five stamens. Returns its layers. */
function lilyFlower(fx, fy, r, turn = 0) {
  const at = (i) => (i * TAU) / 6 + Math.PI / 6 + turn;
  const petals = Array.from({ length: 6 }, (_, i) => {
    const tip = polar(fx, fy, r, at(i));
    const l = polar(fx, fy, r * 0.54, at(i) - 0.42);
    const rr = polar(fx, fy, r * 0.54, at(i) + 0.42);
    return `M${fx} ${fy}Q${pt(l)} ${pt(tip)}Q${pt(rr)} ${fx} ${fy}Z`;
  }).join('');
  const veins = Array.from({ length: 6 }, (_, i) => line(polar(fx, fy, r * 0.2, at(i)), polar(fx, fy, r * 0.68, at(i)))).join('');
  const stamens = Array.from({ length: 5 }, (_, i) => line(polar(fx, fy, r * 0.1, turn - 0.7 + i * 0.35), polar(fx, fy, r * 0.36, turn - 0.7 + i * 0.35))).join('');
  const anthers = Array.from({ length: 5 }, (_, i) => circle(...polar(fx, fy, r * 0.39, turn - 0.7 + i * 0.35), r * 0.04 + 1)).join('');
  const w = Math.max(2.5, r / 35);
  return [S.both(petals, PALE, w), S.line(veins, w / 2, GOLD, ' opacity=".7"'), S.line(stamens, w * 0.6), S.fill(anthers, '#C2603A')];
}

// ---------- the designs ----------
// Each draws around (CX, CY), inside roughly x 170..830, y 330..1130, and nothing in it touches anything else.

/** The radiant heart (an earlier design): a heart holding a smaller heart, with an eight-pointed star above. */
function radiant() {
  const s = 15;
  // Rays stand straight off the outline a set distance out, long and short in turn. None in the cleft at the
  // top, where the star is, nor where the outline turns sharply at the point; the point gets one of its own.
  const GAP = 28;
  const rays = [];
  const sparks = [];
  const marks = alongHeart(CX, CY, s, 52);
  marks.forEach(({ p, a, share }, i) => {
    const fromTop = Math.min(share, 1 - share); // 0 at the cleft, 0.5 at the point
    if (fromTop < 0.11 || fromTop > 0.47) return;
    const long = i % 2 === 0;
    const r0 = polar(p[0], p[1], GAP, a);
    rays.push(line(r0, polar(p[0], p[1], GAP + (long ? 60 : 32), a)));
    if (!long && i % 6 === 3 && fromTop > 0.12) sparks.push(twinkle(...polar(p[0], p[1], GAP + 104, a), 12 + (i % 3) * 3));
  });
  const tip = [CX, CY + 14.5 * s];
  rays.push(line([tip[0], tip[1] + GAP], [tip[0], tip[1] + GAP + 48]));
  const top = CY - 14.5 * s; // the top of the lobes
  return [
    S.line(rays.join(''), 4),
    S.fill(sparks.join(''), PALE),
    S.both(heartPath(CX, CY, s), `${GOLD}30`, 8),
    S.line(insetHeart(CX, CY, s, 26), 2.5, GOLD, ' opacity=".55"'),
    S.both(heartPath(CX, CY + 6, s * 0.52), GOLD, 6),
    S.line(heartPath(CX, CY + 8, s * 0.24), 5, NAVY),
    S.both(starPath(CX, top - 112, 8, 64, 24), GOLD, 5),
    S.fill(starPath(CX, top - 112, 4, 28, 8), PALE),
  ];
}

/** Inside a closed outline (even-odd rule). */
function inside(pts, [x, y]) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
/** How far a point is from an outline's nearest edge. */
function clearance(pts, [x, y]) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return best;
}

/**
 * Virgo exactly as the sky draws it: the stars and stick figure from src/scene/virgo.ts (H. A. Rey's maiden),
 * read from that file so the card and the sky never differ.
 */
const VIRGO = (() => {
  const src = readFileSync('src/scene/virgo.ts', 'utf8');
  const stars = Object.fromEntries(
    [...src.matchAll(/(\w+): \{ ra: ([\d.-]+), dec: ([\d.-]+), mag: ([\d.-]+) \}/g)].map(([, n, ra, dec, mag]) => [n, [+ra, +dec, +mag]]),
  );
  const lines = [...src.matchAll(/\['(\w+)', '(\w+)'\]/g)].map(([, a, b]) => [a, b]);
  return { stars, lines };
})();

/**
 * Virgo drawn inside an outline, near (cx, cy), the right way up as in the sky (east to the left), moved up or
 * down to where it can be largest, and as large as fits with `margin` to spare.
 */
function virgoIn(outline, cx, cy, margin) {
  const D = Math.PI / 180;
  const list = Object.entries(VIRGO.stars);
  const ra0 = list.reduce((m, [, [ra]]) => m + ra, 0) / list.length;
  const de0 = list.reduce((m, [, [, de]]) => m + de, 0) / list.length;
  // Onto the plane touching the sky at the figure's middle, as the sky does it.
  const flat = (ra, de) => {
    const c = Math.sin(de0 * D) * Math.sin(de * D) + Math.cos(de0 * D) * Math.cos(de * D) * Math.cos((ra - ra0) * D);
    return [
      (Math.cos(de * D) * Math.sin((ra - ra0) * D)) / c,
      (Math.cos(de0 * D) * Math.sin(de * D) - Math.sin(de0 * D) * Math.cos(de * D) * Math.cos((ra - ra0) * D)) / c,
    ];
  };
  const place = (k, dy) =>
    Object.fromEntries(list.map(([name, [ra, de, mag]]) => {
      const [u, v] = flat(ra, de);
      return [name, [cx - u * k, cy + dy - v * k, mag]];
    }));
  const fits = (at) => Object.values(at).every(([x, y]) => inside(outline, [x, y]) && clearance(outline, [x, y]) > margin);
  let best = { k: 0, dy: 0 };
  for (let dy = -70; dy <= 50; dy += 5) {
    let k = 900;
    while (k > 50 && !fits(place(k, dy))) k -= 5;
    if (k > best.k) best = { k, dy };
  }
  const at = place(best.k, best.dy);
  const lines = VIRGO.lines.map(([a, b]) => line(at[a], at[b])).join('');
  const stars = Object.values(at).map(([x, y, mag]) => (mag < 2 ? twinkle(x, y, 20) : circle(x, y, Math.max(2.6, 8.5 - mag * 1.3)))).join('');
  return [S.line(lines, 2.5, PALE, ' opacity=".55"'), S.fill(stars, PALE)];
}

/**
 * A strip that bends as it goes: it starts at (x, y) heading at angle a0 (as polar's), and turns by `bend`
 * radians in all, more and more toward its end (the power). Returns its middle line, point by point.
 */
function spine(x, y, a0, len, bend, power = 2.5, steps = 28) {
  const pts = [[x, y]];
  for (let i = 1; i <= steps; i++) {
    const t = (i - 0.5) / steps;
    const a = a0 + bend * t ** power;
    const [px, py] = pts[pts.length - 1];
    pts.push([px + (Math.sin(a) * len) / steps, py - (Math.cos(a) * len) / steps]);
  }
  return pts;
}
/** A petal along a spine: narrow at the base, widest a third of the way, coming to a point. */
function ribbon(pts, width) {
  const L = [];
  const R = [];
  pts.forEach(([x, y], i) => {
    const t = i / (pts.length - 1);
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
    const d = Math.hypot(bx - ax, by - ay) || 1;
    const w = (width / 2) * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.8;
    L.push([x + ((by - ay) / d) * w, y - ((bx - ax) / d) * w]);
    R.push([x - ((by - ay) / d) * w, y + ((bx - ax) / d) * w]);
  });
  return poly([...L, ...R.reverse()]);
}

/**
 * A red spider lily's head, nodding along angle `nod`: a ring of florets, each with six narrow petals that curl
 * right back, and long stamens that sweep out and up. The florets behind are drawn darker.
 */
function spiderLily(hx, hy, nod, size) {
  const DEEP = '#7E1A26';
  const RED = '#D2353C';
  const BRIGHT = '#E8584A';
  const layers = [];
  const florets = [1.05, -0.75, 0.05];
  florets.forEach((off, k) => {
    const back = k < 1;
    const phi = nod + off;
    const [bx, by] = polar(hx, hy, size * 0.08, phi);
    const petals = [];
    [-0.95, -0.55, -0.18, 0.2, 0.58, 0.98].forEach((o, i) => {
      const curl = (o < 0 ? -1 : 1) * (2.3 + 0.4 * ((i * 7) % 3) / 2);
      petals.push(ribbon(spine(bx, by, phi + o * 0.75, size * (0.46 + 0.06 * (i % 2)), curl, 2.6), size * 0.085));
    });
    const stamens = [];
    const tips = [];
    [-0.22, 0, 0.2, 0.38].forEach((o) => {
      const a0 = phi + o;
      // Each sweeps toward straight up, as the stamens of a spider lily do.
      let toUp = -a0 % TAU;
      if (toUp > Math.PI) toUp -= TAU;
      if (toUp < -Math.PI) toUp += TAU;
      const pts = spine(bx, by, a0, size * (0.86 + 0.12 * Math.cos(o * 9)), toUp * 0.55, 1.6);
      stamens.push(poly(pts, false));
      tips.push(circle(...pts[pts.length - 1], size * 0.018 + 1.5));
    });
    layers.push(
      S.line(stamens.join(''), Math.max(2, size * 0.012), back ? DEEP : RED),
      S.fill(tips.join(''), back ? DEEP : '#F08A55'),
      S.fill(petals.join(''), back ? DEEP : k === florets.length - 1 ? BRIGHT : RED, ` stroke="${DEEP}" stroke-width="1.5" stroke-linejoin="round"`),
    );
  });
  return layers;
}

/**
 * The stem's curve: cubic-bezier(.44, .12, .81, .52) as it looks drawn (starting flat, rising steeply), turned
 * and scaled, never mirrored, to run from `from` to `to`. `reverse` runs the curve from its other end.
 */
function bezierStem(from, to, reverse = false, lean = 0) {
  let q = [[0, 1], [0.44, 0.88], [0.81, 0.48], [1, 0]];
  if (reverse) q = q.reverse();
  // As complex numbers: z -> a z + b sends q0 to `from` and q3 to `to`.
  const [q0, q3] = [q[0], q[3]];
  const dq = [q3[0] - q0[0], q3[1] - q0[1]];
  const dt = [to[0] - from[0], to[1] - from[1]];
  const den = dq[0] ** 2 + dq[1] ** 2;
  const a = [(dt[0] * dq[0] + dt[1] * dq[1]) / den, (dt[1] * dq[0] - dt[0] * dq[1]) / den];
  const map = ([x, y]) => {
    const u = [x - q0[0], y - q0[1]];
    return [from[0] + a[0] * u[0] - a[1] * u[1], from[1] + a[0] * u[1] + a[1] * u[0]];
  };
  const [p0, p1, p2, p3] = q.map(map);
  // `lean` pushes the last handle sideways, so the top of the stem turns harder (positive: toward the left).
  p2[0] += lean;
  return { d: `M${pt(p0)}C${pt(p1)} ${pt(p2)} ${pt(p3)}`, end: Math.atan2(p3[0] - p2[0], p2[1] - p3[1]) };
}

/**
 * The Heart: a faceted glass heart in the colors of the heart in the sky, with Virgo at its center and a
 * red spider lily arching behind it.
 */
function heart() {
  // The cut of the heart in the sky (src/scene/heart/heart.json, front side): a 10-sided outline and the
  // smaller heart (the table) inside it, joined by a ring of 10 quads. Left half, from the cleft round to the
  // point, as (across, up); mirrored for the right.
  const OUTER = [[0, 0.313], [-0.436, 0.742], [-0.873, 0.572], [-0.978, 0.104], [-0.592, -0.617], [0, -1.063]];
  const TABLE = [[0, 0.018], [-0.193, 0.24], [-0.467, 0.232], [-0.551, -0.011], [-0.279, -0.376], [0, -0.501]];
  const k = 285;
  // The heart sits a little left of and below the middle, so it and the flower above its right lobe weigh
  // evenly on the card's center line, and the flower doesn't crowd the numeral.
  const HX = CX - 25;
  const HY = CY + 30;
  const mid = (0.742 + -1.063) / 2;
  const ring = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [HX + x * k, HY - (y - mid) * k]);
  const outer = ring(OUTER);
  const table = ring(TABLE);
  const n = outer.length;
  const facets = outer.map((_, i) => {
    const j = (i + 1) % n;
    const color = GLASS[(i * 3) % GLASS.length];
    return `<path d="${poly([outer[i], outer[j], table[j], table[i]])}" fill="${color}" fill-opacity=".85" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/>`;
  });
  const tc = (Math.min(...table.map((q) => q[1])) + Math.max(...table.map((q) => q[1]))) / 2;

  // The spider lily: its stem rises from below the heart on the curve of cubic-bezier(.44, .12, .81, .52),
  // passes behind the glass, and comes out at the top right, where the flower nods.
  const head = [CX + 165, CY - 320];
  const stem = bezierStem([CX - 20, CY + 500], head, false, 110);

  // Glints answer the flower and the stem: the largest across from the flower, a middling one across from
  // the stem's foot, and two small ones balancing the lower left and the right.
  const glints = [twinkle(CX - 290, CY - 330, 20), twinkle(CX + 260, CY + 420, 15), twinkle(CX - 300, CY + 390, 12), twinkle(CX + 335, CY + 60, 10)];
  return [
    S.line(stem.d, 7, '#3F7A4E'),
    ...spiderLily(...head, stem.end, 215),
    ...facets,
    `<path d="${poly(table)}" fill="#0C1233" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/>`,
    ...virgoIn(table, HX, tc, 8),
    S.line(poly(outer), 7),
    S.fill(glints.join(''), PALE),
  ];
}

/** The Letter: a sealed envelope addressed to Jem, with a lily laid beside it. */
function letter() {
  const w = 520;
  const h = 340;
  const x0 = CX - w / 2;
  const y0 = CY - h / 2 - 40;
  const env = `M${x0} ${y0}h${w}v${h}h${-w}Z`;
  const flap = `M${x0} ${y0}L${CX} ${y0 + h * 0.56}L${x0 + w} ${y0}`;
  const folds = `M${x0} ${y0 + h}L${CX - 70} ${y0 + h * 0.5}M${x0 + w} ${y0 + h}L${CX + 70} ${y0 + h * 0.5}`;
  // The page peeks out above, with the greeting on it.
  const page = `M${x0 + 40} ${y0}V${y0 - 120}h${w - 80}V${y0}`;
  const greeting = text('Dear Jem,', x0 + 72, y0 - 52, 50, { anchor: 'start', color: NAVY });
  const sealY = y0 + h * 0.56;
  const scallop = poly(Array.from({ length: 48 }, (_, i) => polar(CX, sealY, i % 2 ? 50 : 56, (i * TAU) / 48)));
  // The lily lies below the envelope, clear of it: the stem along the bottom, the flower at its right end.
  const by = y0 + h + 200;
  const fx = CX + 170;
  const fy = by - 30;
  const stem = `M${CX - 240} ${by + 24}Q${CX - 20} ${by + 10} ${fx - 40} ${fy + 6}`;
  const leaf = `M${CX - 100} ${by + 16}Q${CX - 160} ${by - 46} ${CX - 225} ${by - 44}Q${CX - 175} ${by + 2} ${CX - 100} ${by + 16}Z`;
  return [
    S.both(page, PALE, 4),
    greeting.svg,
    S.line(`M${x0 + 72} ${y0 - 22}h${w - 230}`, 3, NAVY, ' opacity=".5"'),
    S.both(env, NAVY, 7),
    S.line(folds, 4, GOLD, ' opacity=".6"'),
    S.line(flap, 7),
    S.both(scallop, '#B8243A', 3),
    S.fill(heartPath(CX, sealY, 1.9), PALE),
    S.line(stem, 6),
    S.both(leaf, `${GOLD}30`, 5),
    ...lilyFlower(fx, fy, 78, 0.3),
    S.fill(twinkle(x0 - 20, y0 - 150, 18) + twinkle(x0 + w + 26, y0 - 90, 13) + twinkle(x0 + w + 40, y0 + h - 20, 16), PALE),
  ];
}

/** The Lily: a lily in bloom under falling snow. */
function lily() {
  const fx = CX;
  const fy = CY - 150;
  const stem = `M${fx} ${fy + 150}C${fx + 8} ${fy + 300} ${fx - 14} ${fy + 430} ${fx} ${fy + 560}`;
  const leafL = `M${fx - 4} ${fy + 400}Q${fx - 120} ${fy + 360} ${fx - 170} ${fy + 260}Q${fx - 70} ${fy + 300} ${fx - 4} ${fy + 400}Z`;
  const leafR = `M${fx + 2} ${fy + 470}Q${fx + 120} ${fy + 440} ${fx + 165} ${fy + 340}Q${fx + 70} ${fy + 370} ${fx + 2} ${fy + 470}Z`;
  const random = rng(25);
  const flakes = [];
  const taken = [[fx, fy, 200], [fx, fy + 350, 190]];
  for (let k = 0; flakes.length < 11 && k < 400; k++) {
    const x = 200 + random() * 600;
    const y = 360 + random() * 760;
    const r = 12 + random() * 16;
    if (taken.some(([tx, ty, tr]) => Math.hypot(x - tx, y - ty) < tr + r + 22)) continue;
    taken.push([x, y, r]);
    flakes.push(snowflake(x, y, r));
  }
  return [
    S.line(flakes.join(''), 3, PALE, ' opacity=".85"'),
    S.line(stem, 7),
    S.both(leafL, `${GOLD}30`, 5),
    S.both(leafR, `${GOLD}30`, 5),
    ...lilyFlower(fx, fy, 175),
  ];
}

/** The card for day 25 (heart), and the alternatives: [numeral, name, draw, accent]. */
const DESIGNS = {
  heart: ['XXIV', 'The Heart', heart, '#E8A7F2'],
  radiant: ['XXIV', 'The Heart', radiant, GOLD],
  letter: ['XXIV', 'The Letter', letter, '#F2A7A7'],
  lily: ['XXIV', 'The Lily', lily, '#A7E4F2'],
};

// ---------- card shell ----------
function card([numeral, name, draw, accent]) {
  const random = rng(25 * 7 + 3);
  const dots = Array.from({ length: 120 }, () => {
    const x = 60 + random() * 880;
    const y = 60 + random() * (H - 120);
    const r = random() ** 3 * 2.6 + 0.6;
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" opacity="${f(0.25 + random() * 0.6)}"/>`;
  }).join('');

  // The banner sits at the bottom; B moves it down from where it was on a 1400-high card.
  const B = H - 1400;
  const title = text(name.toUpperCase(), 500, 1283 + B, 52, { tracking: 0.12, color: GOLD });
  const num = text(numeral, 500, 205, 60, { tracking: 0.08, color: PALE });
  const bw = Math.max(title.width + 120, 380);
  const banner =
    `<path d="M${f(500 - bw / 2)} ${1215 + B}h${f(bw)}l-26 50l26 50h${f(-bw)}l26 -50z" fill="${NAVY}" stroke="${GOLD}" stroke-width="3"/>` +
    `<path d="M${f(500 - bw / 2 + 40)} ${1232 + B}h${f(bw - 80)}M${f(500 - bw / 2 + 40)} ${1298 + B}h${f(bw - 80)}" stroke="${GOLD}" stroke-width="1.5" opacity=".6"/>`;
  const cw = Math.max(num.width + 90, 150);
  const cartouche = `<rect x="${f(500 - cw / 2)}" y="130" width="${f(cw)}" height="96" rx="48" fill="${NAVY}" stroke="${GOLD}" stroke-width="3"/>`;

  const arch = `M80 ${H - 60}V520A420 420 0 0 1 920 520V${H - 60}Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151B3E"/><stop offset="1" stop-color="${NAVY}"/></linearGradient>
<radialGradient id="glow" cx="500" cy="${CY + DY}" r="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${accent}" stop-opacity=".3"/><stop offset=".55" stop-color="${accent}" stop-opacity=".09"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
<clipPath id="inside"><path d="${arch}"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g fill="${PALE}">${dots}</g>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<path d="${arch}" fill="${NAVY}" fill-opacity=".35"/>
<g clip-path="url(#inside)"><g transform="translate(0 ${DY})">${draw().join('\n')}</g></g>
<rect x="30" y="30" width="940" height="${H - 60}" rx="34" fill="none" stroke="${GOLD}" stroke-width="5"/>
<rect x="46" y="46" width="908" height="${H - 92}" rx="24" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".55"/>
<path d="${arch}" fill="none" stroke="${GOLD}" stroke-width="4"/>
<path d="M100 ${H - 60}V528A400 400 0 0 1 900 528V${H - 60}" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".5"/>
${[[60, H - 60], [940, H - 60], [940, 60], [60, 60]].map(([x, y]) => `<path d="${twinkle(x, y, 22)}" fill="${GOLD}"/>`).join('')}
${cartouche}${num.svg}
${banner}${title.svg}
</svg>
`;
}

// ---------- main ----------
const write = (file, svg) => {
  writeFileSync(file, svg);
  console.log(file, `${(svg.length / 1024).toFixed(1)} KB`);
};
mkdirSync('content/art', { recursive: true });
write('content/art/25.svg', card(DESIGNS.heart));
if (process.argv.includes('--options')) {
  mkdirSync('docs/card-25-options', { recursive: true });
  for (const [key, design] of Object.entries(DESIGNS)) write(`docs/card-25-options/${key}.svg`, card(design));
}
