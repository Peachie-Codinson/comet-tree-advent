// Turns the Major Arcana scans in content/Cards-png into card art for days 1–22:
// 00-TheFool.png -> content/art/01.webp ... 21-TheWorld.png -> content/art/22.webp.
// Upscaled 2x with Lanczos, so phones show them sharper than the browser's own scaling would.
//   node scripts/import-cards.mjs
import { readdirSync, rmSync } from 'node:fs';
import sharp from 'sharp';

const SRC = 'content/Cards-png';
const files = readdirSync(SRC).filter((f) => /^\d{2}-.+\.png$/.test(f));
if (files.length !== 22) throw new Error(`Expected 22 Major Arcana in ${SRC}, found ${files.length}`);

for (const file of files.sort()) {
  const day = Number(file.slice(0, 2)) + 1;
  const nn = String(day).padStart(2, '0');
  // Drop any other art for this day (e.g. a vector card from make-deck), so content/art has one image per day.
  for (const old of readdirSync('content/art').filter((f) => f.startsWith(`${nn}.`) && !f.endsWith('.webp')))
    rmSync(`content/art/${old}`);
  const img = sharp(`${SRC}/${file}`);
  const { width, height } = await img.metadata();
  const info = await img
    .resize(width * 2, height * 2, { kernel: 'lanczos3' })
    .webp({ quality: 88, alphaQuality: 90 })
    .toFile(`content/art/${nn}.webp`);
  console.log(`${file} -> content/art/${nn}.webp ${Math.round(info.size / 1024)} KB`);
}
