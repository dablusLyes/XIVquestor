// Downloads game icons and expansion logos from XIVAPI into public/xiv.
// Usage: node scripts/fetch-assets.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'xiv');
const asset = (p) => `https://v2.xivapi.com/api/asset?path=${p}&format=png`;

// Title logo textures stack a Japanese logo over the English one; we keep the English (bottom) half.
const logos = {
  arr: 'ui/uld/Title_Logo_hr1.tex',
  hw: 'ui/uld/Title_Logo300_hr1.tex',
  sb: 'ui/uld/Title_Logo400_hr1.tex',
  shb: 'ui/uld/Title_Logo500_hr1.tex',
  ew: 'ui/uld/Title_Logo600_hr1.tex',
  dt: 'ui/uld/Title_Logo700_hr1.tex',
};

const icons = {
  msq: 'ui/icon/071000/071201_hr1.tex', // main scenario quest marker
  'msq-small': 'ui/icon/061000/061412_hr1.tex', // journal genre icon
};

async function get(p) {
  const res = await fetch(asset(p));
  if (!res.ok) throw new Error(`${res.status} ${p}`);
  return Buffer.from(await res.arrayBuffer());
}

await mkdir(outDir, { recursive: true });

for (const [name, p] of Object.entries(logos)) {
  const img = sharp(await get(p));
  const { width, height } = await img.metadata();
  const half = await img.extract({ left: 0, top: Math.floor(height / 2), width, height: Math.ceil(height / 2) }).png().toBuffer();
  const out = await sharp(half).trim().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  await writeFile(path.join(outDir, `logo-${name}.webp`), out);
  console.log(`logo-${name}.webp ${(out.length / 1024).toFixed(0)} KB`);
}

for (const [name, p] of Object.entries(icons)) {
  const out = await sharp(await get(p)).resize({ width: 96, withoutEnlargement: true }).png().toBuffer();
  await writeFile(path.join(outDir, `${name}.png`), out);
  console.log(`${name}.png ${(out.length / 1024).toFixed(0)} KB`);
}
