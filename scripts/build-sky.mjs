// One-off: converts the sky sources into public/sky/.
//   node scripts/build-sky.mjs <milkyway_2020_4k.exr> <stars.6.json> <constellations.lines.json>
// Sources are listed in README.md.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { FloatType } from 'three';
import sharp from 'sharp';

const [exr, stars, lines] = process.argv.slice(2);
if (!lines) throw new Error('usage: build-sky.mjs <exr> <stars.6.json> <constellations.lines.json>');
mkdirSync('public/sky', { recursive: true });

copyFileSync(stars, 'public/sky/stars.6.json');

const virgo = JSON.parse(readFileSync(lines, 'utf8')).features.find((f) => f.id === 'Vir');
writeFileSync('public/sky/virgo.lines.json', JSON.stringify(virgo.geometry.coordinates));

const buf = readFileSync(exr);
const { data, width, height } = new EXRLoader()
  .setDataType(FloatType)
  .parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const channels = data.length / (width * height);

// Expose so the 99.5th percentile lands just under white, then gamma-encode.
const lum = [];
for (let i = 0; i < width * height; i += 37) {
  const o = i * channels;
  lum.push(Math.max(data[o], data[o + 1] ?? 0, data[o + 2] ?? 0));
}
lum.sort((a, b) => a - b);
const white = lum[Math.floor(lum.length * 0.995)];
console.log({ width, height, channels, white, median: lum[lum.length >> 1] });

const out = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y++) {
  const src = (height - 1 - y) * width; // EXRLoader hands rows back bottom-up
  for (let x = 0; x < width; x++) {
    for (let c = 0; c < 3; c++) {
      const v = Math.min(1, Math.max(0, data[(src + x) * channels + c] / white));
      out[(y * width + x) * 3 + c] = Math.round(255 * v ** (1 / 2.2));
    }
  }
}
const info = await sharp(out, { raw: { width, height, channels: 3 } })
  .resize(2048, 1024, { kernel: 'lanczos3' })
  .jpeg({ quality: 80, mozjpeg: true })
  .toFile('public/sky/milkyway-2k.jpg');
console.log('milkyway-2k.jpg', info.size, 'bytes');
