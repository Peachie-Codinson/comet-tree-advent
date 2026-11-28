// Draws vector cards: 22 Major Arcana for days 1–22, then The Eyes, The Mind and The Heart.
// Writes content/art/NN.svg for each day that has no other art (days 1–22 use the tarot scans). All text is outlined from Fraunces, so the files need no fonts.
//   node scripts/make-deck.mjs            (all cards)
//   node scripts/make-deck.mjs 7 25       (just these days)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';

const require = createRequire(import.meta.url);
const fontFile = require.resolve('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2');
const ttf = Uint8Array.from(await wawoff2.decompress(readFileSync(fontFile)));
const font = opentype.parse(ttf.buffer);

export const CARDS = [
  ['0', 'The Fool', fool, 'a walking staff with a bundle at the edge of a cliff, under a small sun, with a rose'],
  ['I', 'The Magician', magician, 'a wand beneath an infinity sign, over a table set with a cup, a coin, a sword and a rod'],
  ['II', 'The High Priestess', priestess, 'a crescent moon and a scroll between two pillars'],
  ['III', 'The Empress', empress, 'a heart-shaped shield with the sign of Venus under an arc of twelve stars, between wheat stalks'],
  ['IV', 'The Emperor', emperor, 'a throne with spiral ram horns before mountain peaks, with an orb'],
  ['V', 'The Hierophant', hierophant, 'a triple cross above two crossed keys'],
  ['VI', 'The Lovers', lovers, 'a winged sun over two linked rings'],
  ['VII', 'The Chariot', chariot, 'a chariot under a canopy of stars, drawn by a light and a dark orb'],
  ['VIII', 'Strength', strength, 'a flowering wreath in the shape of a lion mane, under an infinity sign'],
  ['IX', 'The Hermit', hermit, 'a lantern holding a six-pointed star, hung from a staff on a mountain top'],
  ['X', 'Wheel of Fortune', wheel, 'an eight-spoked wheel inside rings, with a star at each corner'],
  ['XI', 'Justice', justice, 'an upright sword through a pair of balanced scales'],
  ['XII', 'The Hanged Man', hanged, 'a halo hanging upside down from a living T-shaped cross'],
  ['XIII', 'Death', death, 'a five-petalled rose before a sun rising between two towers'],
  ['XIV', 'Temperance', temperance, 'water flowing between two cups, above a winding path to a crowned sun'],
  ['XV', 'The Devil', devil, 'an inverted star between curling horns, above hanging chains'],
  ['XVI', 'The Tower', towerCard, 'a lightning bolt striking a tower on a peak, its crown falling'],
  ['XVII', 'The Star', starCard, 'a great eight-pointed star among seven small stars, over a rippling pool'],
  ['XVIII', 'The Moon', moon, 'a crescent within a full moon over two towers and a winding path to the water'],
  ['XIX', 'The Sun', sun, 'a sun with straight and wavy rays above a row of sunflowers'],
  ['XX', 'Judgement', judgement, 'a bannered trumpet sounding through rays and clouds over the waves'],
  ['XXI', 'The World', world, 'a laurel wreath tied with ribbons around a star, with a mark at each corner'],
  ['XXII', 'The Eyes', eyes, 'two open eyes with starlit irises, shedding small stars'],
  ['XXIII', 'The Mind', mind, 'a spiral labyrinth wrapped in a constellation, crowned by a small flame'],
  ['XXIV', 'The Heart', heart, 'a radiant heart holding a smaller heart, with an eight-pointed star above'],
];

const HUES = ['#E5484D', '#2F9E6B', '#F2B84B', '#7CC4F5', '#A970D8', '#FF8A65'];
const GOLD = '#F4CF7C';
const PALE = '#FFF3D6';
const NAVY = '#070B1F';
const W = 1000;
/** The tarot scans' shape (300 x 527). Emblems are drawn in a 1000 x 1400 box and moved down by DY. */
const H = Math.round((W * 527) / 300);
const DY = Math.round((H - 1400) / 2);
const CX = 500;
const CY = 720;

// ---------- small helpers ----------
const f = (n) => +n.toFixed(1);
const pt = (p) => `${f(p[0])} ${f(p[1])}`;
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
const arc = (cx, cy, r, a0, a1) => {
  const p0 = polar(cx, cy, r, a0);
  const p1 = polar(cx, cy, r, a1);
  return `M${pt(p0)}A${f(r)} ${f(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${a1 > a0 ? 1 : 0} ${pt(p1)}`;
};
const starPath = (cx, cy, n, outer, inner, phase = 0) =>
  poly(Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? inner : outer, phase + (i * Math.PI) / n)));
const sample = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const curve = (n, fn, close = false) => poly(sample(n, fn), close);
/** A sparkle: four long points. */
const twinkle = (cx, cy, r) => starPath(cx, cy, 4, r, r * 0.22);

/** Drawing styles. `s` strokes in gold; `fill` fills; `soft` washes in the accent. */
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

// ---------- shared pieces ----------
const lemniscate = (cx, cy, a, w = 7) =>
  S.line(curve(80, (t) => {
    const u = t * TAU;
    const k = 1 + Math.sin(u) ** 2;
    return [cx + (a * Math.cos(u)) / k, cy + (a * Math.sin(u) * Math.cos(u)) / k];
  }, true), w);

const crescent = (cx, cy, r, inset, tilt = 0) => {
  const [ox, oy] = polar(0, 0, inset, tilt);
  const top = polar(cx, cy, r, tilt - 1.9);
  const bot = polar(cx, cy, r, tilt + 1.9);
  void ox; void oy;
  const r2 = r * 0.82;
  return `M${pt(top)}A${r} ${r} 0 1 0 ${pt(bot)}A${f(r2)} ${f(r2)} 0 1 1 ${pt(top)}Z`;
};

const heartCurve = (cx, cy, s) =>
  curve(120, (t) => {
    const u = t * TAU;
    const x = 16 * Math.sin(u) ** 3;
    const y = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u);
    return [cx + x * s, cy - y * s];
  }, true);

const rays = (cx, cy, r0, r1, n, w = 5, phase = 0, every = 1) =>
  S.line(
    Array.from({ length: n }, (_, i) =>
      i % every ? '' : line(polar(cx, cy, r0, phase + (i * TAU) / n), polar(cx, cy, r1, phase + (i * TAU) / n)),
    ).join(''),
    w,
  );

const wavyRay = (cx, cy, r0, r1, a, amp) =>
  curve(30, (t) => {
    const r = r0 + (r1 - r0) * t;
    const off = Math.sin(t * TAU * 1.5) * amp * (1 - t * 0.4);
    return polar(cx, cy, r, a + off / r);
  });

const waves = (x0, x1, y, amp, len, w = 5) =>
  S.line(curve(Math.round((x1 - x0) / 6), (t) => {
    const x = x0 + (x1 - x0) * t;
    return [x, y + Math.sin(((x - x0) / len) * TAU) * amp];
  }), w);

const leaf = (x, y, len, ang, wid = 0.36) => {
  const tip = polar(x, y, len, ang);
  const m1 = polar(x, y, len * 0.5, ang + wid);
  const m2 = polar(x, y, len * 0.5, ang - wid);
  return `M${pt([x, y])}Q${pt(m1)} ${pt(tip)}Q${pt(m2)} ${pt([x, y])}Z`;
};

const rose = (cx, cy, r, petals = 5) => {
  let d = '';
  for (let i = 0; i < petals; i++) {
    const a = (i * TAU) / petals;
    const c = polar(cx, cy, r * 0.55, a);
    d += circle(c[0], c[1], r * 0.48);
  }
  return d;
};

const tower = (x, base, w, h, crenels = 3) => {
  const top = base - h;
  const cw = w / (crenels * 2 - 1);
  const pts = [[x - w / 2, base], [x - w / 2, top]];
  for (let i = 0; i < crenels * 2 - 1; i++) {
    const x0 = x - w / 2 + i * cw;
    if (i % 2) pts.push([x0, top + cw * 0.8], [x0 + cw, top + cw * 0.8]);
    else pts.push([x0, top], [x0 + cw, top]);
  }
  pts.push([x + w / 2, top], [x + w / 2, base]);
  return poly(pts);
};

const cup = (x, y, s) =>
  `M${pt([x - 40 * s, y - 50 * s])}Q${pt([x - 40 * s, y + 10 * s])} ${pt([x, y + 12 * s])}Q${pt([x + 40 * s, y + 10 * s])} ${pt([x + 40 * s, y - 50 * s])}Z` +
  line([x, y + 12 * s], [x, y + 46 * s]) +
  line([x - 26 * s, y + 50 * s], [x + 26 * s, y + 50 * s]);

const sword = (x, y0, y1, w = 18) =>
  poly([[x, y0], [x + w / 2, y0 + w * 1.4], [x + w / 2, y1], [x - w / 2, y1], [x - w / 2, y0 + w * 1.4]]) +
  line([x - w * 2.4, y1], [x + w * 2.4, y1]) +
  line([x, y1], [x, y1 + w * 3.2]) +
  circle(x, y1 + w * 3.8, w * 0.6);

const chainLink = (x, y, w, h, vertical) =>
  vertical
    ? `M${f(x - w / 2)} ${f(y)}a${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(w)} 0v${f(h - w)}a${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(-w)} 0Z`
    : line([x - 3, y], [x - 3, y + h]);

// ---------- the 25 emblems ----------
// Each returns SVG drawn around (CX, CY), inside roughly x 170..830, y 330..1130.
// `a` is the card's accent, `soft` a translucent wash of it.

function fool(a, soft) {
  const ground = poly([[170, 1110], [170, 960], [430, 920], [560, 960], [610, 1110]]);
  const staffTop = [690, 470];
  const staffBot = [470, 940];
  return [
    S.both(ground, soft),
    S.line(line([600, 1000], [640, 1110]), 4),
    rays(700, 420, 70, 120, 16, 5),
    S.both(circle(700, 420, 52), a, 6),
    S.line(line(staffBot, staffTop), 9),
    S.both(`M${pt([675, 505])}q-70 10 -95 75q60 30 110 -20z`, soft, 6),
    S.line(line([675, 505], [640, 470]), 5),
    S.both(rose(330, 760, 70), soft, 6),
    S.fill(circle(330, 760, 22), GOLD),
    S.line(`M330 830Q320 900 360 940`, 6),
    S.both(leaf(328, 870, 70, -1.2), soft, 5),
    S.fill(twinkle(260, 520, 26), PALE),
    S.fill(twinkle(780, 760, 18), PALE),
  ];
}

function magician(a, soft) {
  const tableY = 930;
  return [
    lemniscate(500, 410, 150, 9),
    S.line(line([500, 500], [500, 860]), 12),
    S.fill(circle(500, 500, 18), PALE),
    S.fill(circle(500, 860, 14), GOLD),
    S.both(poly([[210, tableY], [790, tableY], [760, tableY + 40], [240, tableY + 40]]), soft, 6),
    S.line(line([260, tableY + 40], [260, 1110]) + line([740, tableY + 40], [740, 1110]), 7),
    S.both(cup(270, 880, 0.9), soft, 6),
    S.both(circle(400, 880, 40) + starPath(400, 880, 5, 34, 13), soft, 5),
    S.line(sword(610, 760, 875, 14).replace(/M[^M]*$/, ''), 5),
    S.line(line([720, 780], [720, 920]) + circle(720, 772, 12), 7),
    S.fill(twinkle(330, 610, 22), PALE),
    S.fill(twinkle(670, 620, 22), PALE),
  ];
}

function priestess(a, soft) {
  const pillar = (x, dark) =>
    S.both(`M${x - 50} 1110V470h100V1110Z`, dark ? NAVY : soft, 7) +
    S.both(`M${x - 66} 470h132l-16 -40h-100z`, dark ? NAVY : soft, 6) +
    S.both(`M${x - 66} 1110h132v-26h-132z`, dark ? NAVY : soft, 6);
  return [
    pillar(250, true),
    pillar(750, false),
    S.both(crescent(500, 470, 110, 0), a, 7),
    S.both(`M410 760h180v260h-180z`, soft, 7),
    S.line(`M410 760q-30 0 -30 -30t30 -30h180q30 0 30 30t-30 30` + `M410 1020q-30 0 -30 30t30 30h180q30 0 30 -30t-30 -30`, 6),
    S.line(line([440, 820], [560, 820]) + line([440, 870], [560, 870]) + line([440, 920], [540, 920]) + line([440, 970], [520, 970]), 4),
    S.fill(circle(500, 650, 10) + circle(470, 660, 7) + circle(530, 660, 7), GOLD),
  ];
}

function empress(a, soft) {
  const starsArc = Array.from({ length: 12 }, (_, i) => {
    const ang = -1.15 + (i * 2.3) / 11;
    const [x, y] = polar(500, 800, 400, ang);
    return starPath(x, y, 6, 22, 9);
  }).join('');
  const wheat = (x, flip) => {
    let d = `M${x} 1100Q${x + flip * 10} 900 ${x - flip * 10} 640`;
    const grains = [];
    for (let i = 0; i < 7; i++) {
      const y = 680 + i * 50;
      const xx = x - flip * 10 + flip * (i * 3);
      grains.push(leaf(xx, y, 55, flip * -0.6), leaf(xx, y, 55, flip * 0.6 + 0));
    }
    return S.line(d, 6) + S.both(grains.join(''), soft, 4);
  };
  return [
    S.fill(starsArc, PALE),
    wheat(220, 1),
    wheat(780, -1),
    S.both(heartCurve(500, 760, 15), soft, 8),
    S.line(circle(500, 700, 70) + line([500, 770], [500, 900]) + line([440, 840], [560, 840]), 10, PALE),
    S.both(`M380 1100h240l-30 -60h-180z`, a, 6),
  ];
}

function emperor(a, soft) {
  const horn = (cx, dir) =>
    S.line(curve(80, (t) => {
      const ang = t * 3.4 * Math.PI;
      const r = 70 * (1 - t * 0.85);
      return [cx + dir * r * Math.cos(ang), 560 + r * Math.sin(ang)];
    }), 8);
  return [
    S.both(poly([[170, 1110], [300, 820], [380, 920], [500, 720], [620, 920], [700, 820], [830, 1110]]), soft, 6),
    S.both(`M330 1110V600q0 -60 60 -60h220q60 0 60 60V1110Z`, NAVY, 8),
    S.line(`M330 760h340M370 600h260v120h-260z`, 6),
    horn(300, -1),
    horn(700, 1),
    S.both(circle(500, 900, 70), a, 7),
    S.line(line([430, 900], [570, 900]) + arc(500, 900, 70, -Math.PI / 2, Math.PI / 2), 5),
    S.line(`M500 830v-40M480 800h40`, 7),
    S.line(circle(500, 400, 40) + line([500, 440], [500, 530]) + line([450, 465], [550, 465]), 9, PALE),
  ];
}

function hierophant(a, soft) {
  const key = (rot) =>
    `<g transform="rotate(${rot} 500 900)">` +
    S.both(circle(500, 690, 50) + circle(500, 690, 20), soft, 7) +
    S.line(`M500 740V1080M500 1040h50M500 1000h36`, 9) +
    `</g>`;
  return [
    key(-32),
    key(32),
    S.line(`M500 330V820M440 410h120M410 480h180M380 550h240`, 11, PALE),
    S.fill(circle(500, 330, 16) + circle(440, 410, 12) + circle(560, 410, 12) + circle(410, 480, 12) + circle(590, 480, 12) + circle(380, 550, 12) + circle(620, 550, 12), a),
  ];
}

function lovers(a, soft) {
  const wing = (dir) =>
    Array.from({ length: 5 }, (_, i) => {
      const len = 260 - i * 40;
      const y = 470 + i * 26;
      return S.line(`M${500 + dir * 70} ${y}q${dir * len * 0.5} -${80 - i * 10} ${dir * len} ${-20 + i * 8}`, 6);
    }).join('');
  return [
    wing(-1),
    wing(1),
    rays(500, 480, 80, 120, 20, 4),
    S.both(circle(500, 480, 68), a, 7),
    S.both(circle(420, 860, 130), soft, 9),
    S.line(circle(580, 860, 130), 9),
    S.line(arc(420, 860, 130, 0.9, 1.7), 13, NAVY),
    S.line(arc(420, 860, 130, 0.7, 1.9), 9),
    S.line(arc(580, 860, 130, Math.PI + 0.9, Math.PI + 1.6), 13, NAVY),
    S.fill(twinkle(500, 860, 30), PALE),
  ];
}

function chariot(a, soft) {
  const canopy = Array.from({ length: 9 }, (_, i) => starPath(260 + i * 60, 420 + Math.abs(i - 4) * 8, 6, 15, 6)).join('');
  const wheel = (x) => S.both(circle(x, 1000, 70), NAVY, 7) + rays(x, 1000, 0, 70, 8, 4);
  return [
    S.line(`M220 470Q500 380 780 470M240 470V700M760 470V700`, 7),
    S.fill(canopy, PALE),
    S.both(`M260 700h480l-40 260h-400z`, soft, 8),
    S.both(starPath(500, 810, 8, 70, 30), a, 5),
    wheel(320),
    wheel(680),
    S.both(circle(260, 1090, 36), PALE, 5),
    S.both(circle(740, 1090, 36), NAVY, 6),
  ];
}

function strength(a, soft) {
  const mane = curve(240, (t) => {
    const u = t * TAU;
    const r = 220 + 28 * Math.sin(u * 14);
    return polar(500, 830, r, u);
  }, true);
  const flowers = Array.from({ length: 10 }, (_, i) => {
    const [x, y] = polar(500, 830, 250, (i * TAU) / 10 + 0.3);
    return rose(x, y, 24);
  }).join('');
  return [
    lemniscate(500, 450, 140, 9),
    S.both(mane, soft, 7),
    S.both(circle(500, 830, 150), NAVY, 6),
    S.both(flowers, a, 4),
    S.line(`M440 790q20 -20 40 0M520 790q20 -20 40 0M480 880q20 20 40 0M500 840v40`, 7, PALE),
    S.both(leaf(500, 930, 60, Math.PI), soft, 5),
  ];
}

function hermit(a, soft) {
  return [
    S.both(poly([[170, 1110], [500, 900], [830, 1110]]), soft, 6),
    S.line(`M420 1110L540 360`, 10),
    S.line(`M560 470l120 0`, 7),
    rays(640, 640, 120, 175, 18, 4),
    S.line(`M640 470v60`, 5),
    S.both(`M590 530h100l-15 30v130l15 30h-100l15 -30v-130z`, soft, 7),
    S.fill(starPath(640, 625, 6, 38, 20) , PALE),
    S.both(`M610 530l30 -30l30 30z`, a, 5),
    S.fill(twinkle(260, 480, 20) + twinkle(320, 700, 14) + twinkle(780, 420, 16), PALE),
  ];
}

function wheel(a, soft) {
  const corners = [[230, 430], [770, 430], [230, 1060], [770, 1060]].map(([x, y]) => twinkle(x, y, 42)).join('');
  const marks = Array.from({ length: 8 }, (_, i) => {
    const [x, y] = polar(500, 745, 225, (i * TAU) / 8 + TAU / 16);
    return circle(x, y, 12);
  }).join('');
  return [
    S.fill(corners, PALE),
    S.both(circle(500, 745, 290), soft, 9),
    S.both(circle(500, 745, 180), NAVY, 7),
    S.fill(marks, a),
    rays(500, 745, 60, 180, 8, 7),
    S.both(circle(500, 745, 60), a, 7),
    S.line(circle(500, 745, 22), 5),
    S.line(arc(500, 745, 255, 0, TAU - 0.01), 3, GOLD, ' stroke-dasharray="4 18"'),
  ];
}

function justice(a, soft) {
  const pan = (x) =>
    S.line(line([x, 600], [x - 70, 820]) + line([x, 600], [x + 70, 820]), 4) +
    S.both(`M${x - 90} 820h180q-20 60 -90 60t-90 -60z`, soft, 6);
  return [
    S.line(`M500 330L520 380V1040H480V380Z`, 7),
    S.fill(`M500 330L520 380V1040H480V380Z`, soft),
    S.line(`M380 1040h240M500 1040v50`, 9),
    S.fill(circle(500, 1110, 20), GOLD),
    S.line(`M300 600H700`, 9),
    S.fill(circle(500, 600, 20), a),
    pan(300),
    pan(700),
    S.fill(twinkle(500, 470, 34), PALE),
  ];
}

function hanged(a, soft) {
  const leaves = [
    leaf(300, 420, 50, -0.6), leaf(380, 400, 50, 0.4), leaf(620, 400, 50, -0.4), leaf(700, 420, 50, 0.6),
    leaf(460, 1040, 50, -2.2), leaf(540, 1040, 50, 2.2),
  ].join('');
  return [
    S.line(`M260 440H740M500 440V1110`, 16),
    S.both(leaves, soft, 4),
    S.line(`M560 440v120`, 5),
    S.line(`M560 560L560 760M560 560l-60 90L560 760`, 9, PALE),
    S.line(`M560 760l-80 60M560 760l80 60`, 9, PALE),
    rays(560, 880, 70, 110, 16, 4),
    S.both(circle(560, 880, 58), a, 7),
  ];
}

function death(a, soft) {
  return [
    S.both(tower(250, 1110, 110, 300), NAVY, 6),
    S.both(tower(750, 1110, 110, 300), NAVY, 6),
    S.both(arc(500, 1110, 170, -Math.PI / 2, Math.PI / 2) + 'Z', soft, 6),
    S.line(Array.from({ length: 9 }, (_, i) => {
      const ang = -1.35 + (i * 2.7) / 8;
      return line(polar(500, 1110, 190, ang), polar(500, 1110, 260, ang));
    }).join(''), 4),
    S.line(`M170 1110H830`, 6),
    S.both(rose(500, 600, 150), soft, 8),
    S.both(rose(500, 600, 70, 5), a, 6),
    S.fill(circle(500, 600, 22), PALE),
    S.both(leaf(400, 760, 90, -2.3) + leaf(600, 760, 90, 2.3), soft, 5),
  ];
}

function temperance(a, soft) {
  const stream = curve(60, (t) => [300 + 400 * t, 560 - Math.sin(t * Math.PI) * 140]);
  return [
    S.both(poly([[170, 1110], [360, 940], [430, 980], [500, 900], [570, 980], [640, 940], [830, 1110]]), soft, 6),
    S.line(`M500 1110Q420 1060 500 1010T500 920`, 5),
    rays(500, 860, 50, 85, 12, 4),
    S.both(circle(500, 860, 40), a, 6),
    S.line(`M470 815l10 -30l20 20l20 -20l10 30`, 5, PALE),
    S.both(cup(300, 620, 1.2), soft, 7),
    S.both(cup(700, 620, 1.2), soft, 7),
    S.line(stream, 9, PALE),
    S.line(curve(60, (t) => [320 + 360 * t, 580 - Math.sin(t * Math.PI) * 110]), 4, PALE, ' opacity=".6"'),
    S.line(poly([[500, 380], [440, 480], [560, 480]]) + `M420 360h160v140h-160z`, 6),
  ];
}

function devil(a, soft) {
  const horn = (dir) => S.both(`M${500 + dir * 80} 520Q${500 + dir * 260} 470 ${500 + dir * 230} 300Q${500 + dir * 200} 440 ${500 + dir * 40} 470Z`, soft, 7);
  const links = (x) =>
    Array.from({ length: 6 }, (_, i) =>
      i % 2
        ? S.line(`M${x - 4} ${820 + i * 50}v50`, 8)
        : S.line(chainLink(x, 820 + i * 50, 34, 64, true), 6),
    ).join('');
  return [
    horn(-1),
    horn(1),
    S.both(circle(500, 640, 150), NAVY, 7),
    S.line(starPath(500, 640, 5, 140, 55, Math.PI), 7, a),
    S.line(`M250 800H750`, 10),
    links(330),
    links(670),
    S.fill(circle(500, 640, 14), PALE),
  ];
}

function towerCard(a, soft) {
  return [
    S.both(poly([[170, 1110], [330, 980], [670, 980], [830, 1110]]), soft, 6),
    S.both(`M400 980V520h200V980Z`, NAVY, 8),
    S.line(`M440 600h30v50h-30zM530 700h30v50h-30zM440 820h30v50h-30z`, 5),
    S.both(`M380 520l40 -60l40 40l40 -60l40 60l40 -40l40 60z`, a, 6, GOLD),
    S.fill(`M720 340L590 520L640 530L560 680L700 490L650 480Z`, PALE),
    S.fill(circle(300, 600, 10) + circle(700, 760, 9) + circle(260, 820, 8) + circle(740, 900, 8) + circle(330, 450, 7), GOLD),
    S.fill(leaf(340, 700, 40, 0.4) + leaf(680, 640, 40, -0.3), a),
  ];
}

function starCard(a, soft) {
  const small = Array.from({ length: 7 }, (_, i) => {
    const [x, y] = polar(500, 560, 270, -1.2 + (i * 2.4) / 6);
    return starPath(x, y, 8, 26, 10);
  }).join('');
  return [
    S.fill(small, PALE),
    S.both(starPath(500, 560, 8, 170, 60), soft, 7),
    S.both(starPath(500, 560, 8, 90, 34, Math.PI / 8), a, 5),
    S.both(`M170 1110V980Q500 930 830 980V1110Z`, soft, 6),
    waves(220, 780, 1020, 8, 70, 4),
    waves(260, 740, 1060, 7, 60, 4),
    S.both(`M240 820q-30 -40 0 -80h60q30 40 0 80z`, soft, 6),
    S.both(`M700 820q-30 -40 0 -80h60q30 40 0 80z`, soft, 6),
    S.line(`M330 790Q380 880 400 990M670 790Q620 880 600 990`, 5, PALE),
  ];
}

function moon(a, soft) {
  const path = `M500 1110C420 1040 600 990 500 920S560 820 500 780`;
  return [
    rays(500, 520, 175, 220, 32, 4, 0, 1),
    S.both(circle(500, 520, 160), soft, 7),
    S.both(crescent(500, 520, 130, 0, -0.5), a, 6),
    S.both(tower(240, 940, 110, 250), NAVY, 6),
    S.both(tower(760, 940, 110, 250), NAVY, 6),
    S.line(`M170 940H830`, 5),
    S.line(path, 6),
    S.both(`M170 1110V1010Q500 980 830 1010V1110Z`, soft, 6),
    waves(220, 780, 1050, 7, 60, 4),
    S.fill(circle(430, 720, 9) + circle(560, 690, 7) + circle(480, 760, 6), PALE),
  ];
}

function sun(a, soft) {
  const straight = rays(500, 600, 200, 300, 16, 8, 0, 2);
  const wavy = Array.from({ length: 8 }, (_, i) => wavyRay(500, 600, 200, 300, ((i * 2 + 1) * TAU) / 16, 14)).join('');
  const flower = (x) =>
    S.line(`M${x} 1110V990`, 6) +
    S.both(Array.from({ length: 10 }, (_, i) => leaf(x, 960, 46, (i * TAU) / 10, 0.5)).join(''), soft, 4) +
    S.fill(circle(x, 960, 18), a);
  return [
    straight,
    S.line(wavy, 6),
    S.both(circle(500, 600, 170), soft, 8),
    S.both(circle(500, 600, 110), a, 6),
    S.line(`M450 570q15 -15 30 0M520 570q15 -15 30 0M450 640q50 40 100 0`, 7, PALE),
    S.line(`M170 1040h660`, 6),
    flower(250),
    flower(375),
    flower(625),
    flower(750),
  ];
}

function judgement(a, soft) {
  const cloud = (x, y, s) => circle(x, y, 40 * s) + circle(x + 50 * s, y - 20 * s, 50 * s) + circle(x + 110 * s, y, 40 * s);
  return [
    rays(620, 480, 110, 330, 22, 3, 3.4, 1),
    S.line(cloud(170, 470, 1.3) + cloud(560, 420, 1.1), 12),
    S.fill(cloud(170, 470, 1.3) + cloud(560, 420, 1.1), NAVY),
    S.both(`M300 900L640 520l30 30L330 930z`, soft, 6),
    S.both(`M640 520l60 -100l40 160z`, a, 6),
    S.both(`M420 760l90 -100l60 110l-90 100z`, PALE, 4),
    S.line(`M478 720l40 40M528 696l-38 86`, 5, a),
    S.both(`M170 1110V1000Q500 960 830 1000V1110Z`, soft, 6),
    waves(200, 800, 1040, 9, 80, 5),
    S.line(`M300 1000v-60h80v60M620 1000v-60h80v60`, 6),
  ];
}

function world(a, soft) {
  const wreath = [];
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * TAU;
    const x = 500 + 200 * Math.sin(t);
    const y = 745 - 300 * Math.cos(t);
    const ang = t + Math.PI / 2 + (i % 2 ? 0.5 : -0.5);
    wreath.push(leaf(x, y, 52, ang, 0.45));
  }
  const corners = [[230, 430], [770, 430], [230, 1060], [770, 1060]].map(([x, y]) => circle(x, y, 34)).join('');
  return [
    S.both(corners, soft, 6),
    S.both(wreath.join(''), soft, 4),
    S.line(curve(120, (t) => [500 + 200 * Math.sin(t * TAU), 745 - 300 * Math.cos(t * TAU)], true), 5),
    S.line(`M440 435q60 -30 120 0q-60 30 -120 0zM440 1055q60 -30 120 0q-60 30 -120 0z`, 6, a),
    S.both(starPath(500, 745, 8, 110, 40), a, 6),
    S.fill(starPath(500, 745, 4, 50, 14), PALE),
  ];
}

function eyes(a, soft) {
  const eye = (cx, cy, s) => {
    const lid = `M${cx - 150 * s} ${cy}Q${cx} ${cy - 150 * s} ${cx + 150 * s} ${cy}Q${cx} ${cy + 150 * s} ${cx - 150 * s} ${cy}Z`;
    const lashes = Array.from({ length: 7 }, (_, i) => {
      const t = (i + 1) / 8;
      const x = cx - 150 * s + 300 * s * t;
      const y = cy - 150 * s * 2 * t * (1 - t) * 1;
      return line([x, y - 6], [x + (t - 0.5) * 50 * s, y - 40 * s]);
    }).join('');
    return (
      S.both(lid, NAVY, 7) +
      S.line(lashes, 5) +
      S.both(circle(cx, cy, 62 * s), soft, 5) +
      rays(cx, cy, 34 * s, 58 * s, 16, 3).replace(GOLD, PALE) +
      S.fill(circle(cx, cy, 30 * s), NAVY) +
      S.fill(twinkle(cx + 12 * s, cy - 12 * s, 20 * s), PALE)
    );
  };
  return [
    S.line(arc(500, 700, 330, -1.1, 1.1), 4),
    S.line(arc(500, 790, 330, Math.PI - 1.1, Math.PI + 1.1), 4),
    eye(330, 700, 1),
    eye(670, 700, 1),
    S.fill(starPath(500, 420, 8, 34, 12), a),
    S.fill(twinkle(330, 860, 16) + twinkle(320, 940, 11) + twinkle(340, 1010, 8) + twinkle(670, 860, 16) + twinkle(680, 940, 11) + twinkle(660, 1010, 8), PALE),
    S.fill(circle(500, 700, 10), a),
  ];
}

function mind(a, soft) {
  const spiral = curve(300, (t) => {
    const u = t * 5 * TAU;
    const r = 20 + 200 * t;
    return polar(500, 770, r, u);
  });
  const nodes = Array.from({ length: 9 }, (_, i) => polar(500, 770, 255 + (i % 3) * 22, (i * TAU) / 9 + 0.2));
  const links = nodes.map((p, i) => line(p, nodes[(i + 1) % 9])).join('') + line(nodes[0], nodes[4]) + line(nodes[2], nodes[6]) + line(nodes[7], nodes[3]);
  return [
    S.both(circle(500, 770, 230), soft, 6),
    S.line(links, 3, PALE, ' opacity=".7"'),
    S.fill(nodes.map(([x, y]) => circle(x, y, 11)).join(''), PALE),
    S.line(spiral, 7),
    S.fill(circle(500, 770, 18), a),
    S.both(`M500 340q-50 60 -30 110q10 30 30 30q20 0 30 -30q20 -50 -30 -110z`, a, 6),
    S.fill(`M500 410q-18 30 -8 52q8 10 16 0q10 -22 -8 -52z`, PALE),
    S.line(`M440 500h120`, 6),
  ];
}

function heart(a, soft) {
  const small = Array.from({ length: 14 }, (_, i) => {
    const [x, y] = polar(500, 760, 330, -2.3 + (i * 4.6) / 13);
    return twinkle(x, y, 12 + (i % 3) * 5);
  }).join('');
  return [
    rays(500, 780, 260, 330, 36, 4, 0, 1),
    S.fill(small, PALE),
    S.both(heartCurve(500, 790, 15), soft, 9),
    S.both(heartCurve(500, 800, 8.5), a, 7),
    S.line(heartCurve(500, 800, 4), 5, PALE),
    S.both(starPath(500, 410, 8, 70, 26), a, 5),
    S.fill(starPath(500, 410, 4, 32, 9), PALE),
  ];
}

// ---------- card shell ----------
function card(index) {
  const day = index + 1;
  const [numeral, name, draw] = CARDS[index];
  const accent = day === 25 ? GOLD : HUES[(day - 1) % 6];
  const soft = `${accent}44`;
  const random = rng(day * 7 + 3);
  const dots = Array.from({ length: 120 }, () => {
    const x = 60 + random() * 880;
    const y = 60 + random() * (H - 120);
    const r = random() ** 3 * 2.6 + 0.6;
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" opacity="${f(0.25 + random() * 0.6)}"/>`;
  }).join('');

  // The banner sits at the bottom; B moves it down from where it was on a 1400-high card.
  const B = H - 1400;
  const title = text(name.toUpperCase(), 500, 1283 + B, name.length > 14 ? 44 : 52, { tracking: 0.12, color: GOLD });
  const num = text(numeral, 500, 205, 60, { tracking: 0.08, color: PALE });
  const bw = Math.max(title.width + 120, 380);
  const banner =
    `<path d="M${f(500 - bw / 2)} ${1215 + B}h${f(bw)}l-26 50l26 50h${f(-bw)}l26 -50z" fill="${NAVY}" stroke="${GOLD}" stroke-width="3"/>` +
    `<path d="M${f(500 - bw / 2 + 40)} ${1232 + B}h${f(bw - 80)}M${f(500 - bw / 2 + 40)} ${1298 + B}h${f(bw - 80)}" stroke="${GOLD}" stroke-width="1.5" opacity=".6"/>`;
  const cw = Math.max(num.width + 90, 150);
  const cartouche = `<rect x="${f(500 - cw / 2)}" y="130" width="${f(cw)}" height="96" rx="48" fill="${NAVY}" stroke="${GOLD}" stroke-width="3"/>`;

  const arch = `M80 ${H - 60}V520A420 420 0 0 1 920 520V${H - 60}Z`;
  const glowR = day === 25 ? 520 : 420;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151B3E"/><stop offset="1" stop-color="${NAVY}"/></linearGradient>
<radialGradient id="glow" cx="500" cy="${CY + DY}" r="${glowR}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${accent}" stop-opacity=".34"/><stop offset=".55" stop-color="${accent}" stop-opacity=".1"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
<clipPath id="inside"><path d="${arch}"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g fill="${PALE}">${dots}</g>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<path d="${arch}" fill="${NAVY}" fill-opacity=".35"/>
<g clip-path="url(#inside)"><g transform="translate(0 ${DY})">${draw(accent, soft).join('\n')}</g></g>
<rect x="30" y="30" width="940" height="${H - 60}" rx="34" fill="none" stroke="${GOLD}" stroke-width="5"/>
<rect x="46" y="46" width="908" height="${H - 92}" rx="24" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".55"/>
<path d="${arch}" fill="none" stroke="${GOLD}" stroke-width="4"/>
<path d="M100 ${H - 60}V528A400 400 0 0 1 900 528V${H - 60}" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".5"/>
${[[60, H - 60], [940, H - 60], [940, 60]].map(([x, y]) => `<path d="${twinkle(x, y, 22)}" fill="${GOLD}"/>`).join('')}
${cartouche}${num.svg}
${banner}${title.svg}
</svg>
`;
}

// ---------- main ----------
const only = process.argv.slice(2).map(Number);
mkdirSync('content/art', { recursive: true });
/** Days with their own art (the tarot scans from import-cards) keep it. */
const supplied = (nn) => readdirSync('content/art').some((f) => f.startsWith(`${nn}.`) && !f.endsWith('.svg'));
for (let i = 0; i < CARDS.length; i++) {
  if (only.length && !only.includes(i + 1)) continue;
  if (supplied(String(i + 1).padStart(2, '0'))) continue;
  const svg = card(i);
  const file = `content/art/${String(i + 1).padStart(2, '0')}.svg`;
  writeFileSync(file, svg);
  console.log(file, `${(svg.length / 1024).toFixed(1)} KB`);
}
