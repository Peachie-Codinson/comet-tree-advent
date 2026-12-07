// Turns the scans in content/Cards-png into card art: the card back, the Major Arcana for days 1–22
// (00-TheFool.png -> content/art/01.webp ... 21-TheWorld.png -> content/art/22.webp), and two of the Minor Arcana for
// days 23 and 24 (Swords03.png, the Three of Swords, and Swords10.png, the Ten).
// The fronts are upscaled 2x with Lanczos, so phones show them sharper than the browser's own scaling would.
//   node scripts/import-cards.mjs
import { readdirSync, rmSync } from 'node:fs';
import sharp from 'sharp';

const SRC = 'content/Cards-png';
const files = readdirSync(SRC).filter((f) => /^\d{2}-.+\.png$/.test(f));
if (files.length !== 22) throw new Error(`Expected 22 Major Arcana in ${SRC}, found ${files.length}`);

// The card back: cardback_2.jpg if present, else cardback.jpg. Shown on the back of every card as it flies.
const back = ['cardback_2.jpg', 'cardback.jpg'].find((f) => readdirSync(SRC).includes(f));
if (!back) throw new Error(`No cardback_2.jpg or cardback.jpg in ${SRC}`);
{
  // Native size: its fine engraving makes an upscale cost far more bytes than it adds in sharpness.
  const info = await sharp(`${SRC}/${back}`).webp({ quality: 85 }).toFile('content/card-back.webp');
  console.log(`${back} -> content/card-back.webp ${Math.round(info.size / 1024)} KB`);
}

/** One scan -> one day's art, replacing any other art for that day. */
async function importCard(file, day) {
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

for (const file of files.sort()) await importCard(file, Number(file.slice(0, 2)) + 1);
for (const [day, file] of [[23, 'Swords03.png'], [24, 'Swords10.png']]) await importCard(file, day);
