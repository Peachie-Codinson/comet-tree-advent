// Fills in any missing content/art/NN.* (as WebP) and content/days/NN.md with placeholders.
// Existing files are never touched, so it is safe to rerun.
//   node scripts/make-placeholders.mjs
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const HUES = ['#E5484D', '#2F9E6B', '#F2B84B', '#7CC4F5', '#A970D8', '#FF8A65'];
const GOLD = '#FFC96B';
const W = 1000;
const H = 1400;
mkdirSync('content/art', { recursive: true });
mkdirSync('content/days', { recursive: true });

function rng(seed) {
  let a = seed * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => n.toFixed(1);
const at = (cx, cy, r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];

function star(cx, cy, points, outer, inner, phase = 0) {
  const p = Array.from({ length: points * 2 }, (_, i) =>
    at(cx, cy, i % 2 ? inner : outer, phase + (i * Math.PI) / points),
  );
  return `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
}

function pines(random, base, scale, fill) {
  let out = '';
  for (let x = -60; x < W + 60; x += 70 * scale + random() * 60 * scale) {
    const h = (200 + random() * 170) * scale;
    const w = h * 0.36;
    let d = `M${f(x)} ${f(base - h)}`;
    for (const side of [1, -1]) {
      const tiers = [0.36, 0.66, 1];
      const pts = tiers.flatMap((k, i) => [
        [x + side * w * 0.5 * k, base - h * (1 - k)],
        i < 2 ? [x + side * w * 0.22 * k, base - h * (1 - k) - h * 0.02] : [x, base],
      ]);
      d += (side === 1 ? pts : pts.reverse()).map(([a, b]) => `L${f(a)} ${f(b)}`).join('');
    }
    out += `<path d="${d}Z" fill="${fill}"/>`;
  }
  return out;
}

function art(day) {
  const random = rng(day + 41);
  const hue = day === 25 ? GOLD : HUES[(day - 1) % 6];
  const cx = W / 2;
  const cy = 560;
  const fold = 5 + ((day * 4) % 9);
  let sky = '';
  for (let i = 0; i < 150; i++) {
    const r = 0.8 + random() ** 4 * 4;
    sky += `<circle cx="${f(random() * W)}" cy="${f(random() * 1050)}" r="${f(r)}" fill="#FFF3D6" opacity="${f(0.25 + random() * 0.7)}"/>`;
  }
  let rosette = '';
  const rings = 3 + (day % 3);
  for (let i = 0; i < rings; i++) {
    const outer = 300 - i * (190 / rings);
    rosette += `<path d="${star(cx, cy, fold, outer, outer * (0.46 + 0.1 * (i % 2)), (i * Math.PI) / fold)}" fill="${i % 2 ? hue : 'none'}" fill-opacity=".16" stroke="${i % 2 ? hue : GOLD}" stroke-width="${f(5 - i * 0.7)}" stroke-linejoin="round"/>`;
  }
  for (let i = 0; i < fold * 2; i++) {
    const a = (i * Math.PI) / fold;
    const [x1, y1] = at(cx, cy, 330, a);
    const [x2, y2] = at(cx, cy, i % 2 ? 372 : 420, a);
    rosette += `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>`;
    const [x3, y3] = at(cx, cy, i % 2 ? 388 : 440, a);
    rosette += `<circle cx="${f(x3)}" cy="${f(y3)}" r="${i % 2 ? 4 : 7}" fill="${i % 2 ? GOLD : hue}"/>`;
  }
  // A moon that waxes through the month, full on the 25th.
  const R = 74;
  const k = Math.cos((Math.PI * day) / 25) * R;
  const moon = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#0B1026"/><path d="M${cx} ${cy - R}A${R} ${R} 0 0 1 ${cx} ${cy + R}A${f(Math.abs(k))} ${R} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - R}Z" fill="#FFF3D6"/><circle cx="${cx}" cy="${cy}" r="${R + 12}" fill="none" stroke="${GOLD}" stroke-width="3"/>`;
  let tail = '';
  for (let i = 0; i <= 260; i++) {
    const u = i / 260;
    const a = u * Math.PI * 4 + day;
    const x = cx + (1 - u) * 330 * Math.sin(a);
    const y = 1340 - u * 260 + (1 - u) * 26 * Math.cos(a);
    tail += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.2 + u * 3.4)}" fill="${GOLD}" opacity="${f(0.12 + u * 0.7)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070B1F"/><stop offset=".62" stop-color="#1B2150"/><stop offset="1" stop-color="${hue}" stop-opacity=".55"/></linearGradient>
<radialGradient id="g" cx=".5" cy=".4" r=".5"><stop offset="0" stop-color="${hue}" stop-opacity=".5"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#0B1026"/><rect width="${W}" height="${H}" fill="url(#s)"/><rect width="${W}" height="${H}" fill="url(#g)"/>
${sky}${rosette}${moon}
${pines(random, 1300, 1.15, '#131A3D')}${pines(random, 1420, 1.45, '#0A0F28')}
${tail}
</svg>`;
}

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];

function markdown(day, nn) {
  const fold = NUMBER[5 + ((day * 4) % 9)];
  return `---
title: "${day === 25 ? 'Christmas Day' : `Day ${day}`}"
art: art/${nn}.webp
artAlt: "Placeholder art: a gold ${fold}-pointed rosette around a moon, above dark pines"
---

This is a placeholder for day ${day}. Replace it with your own message, with *italics* and **bold** as needed.

## A subheading

More text goes here. Lists, quotes and links all work.

> A quote, if you want one.
`;
}

for (let day = 1; day <= 25; day++) {
  const nn = String(day).padStart(2, '0');
  const artFile = `content/art/${nn}.webp`;
  const mdFile = `content/days/${nn}.md`;
  if (!readdirSync('content/art').some((f) => f.startsWith(`${nn}.`))) {
    const info = await sharp(Buffer.from(art(day))).webp({ quality: 82 }).toFile(artFile);
    console.log(artFile, Math.round(info.size / 1024), 'KB');
  }
  if (!existsSync(mdFile)) writeFileSync(mdFile, markdown(day, nn));
}
