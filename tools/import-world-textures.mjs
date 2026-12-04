// One-off importer for the photo textures the 3D farm uses (assets/textures/world/). The sources are the owner's
// own texture set (512 px WebP, seamless); this picks the handful the farm uses, neutralises the ones that are
// tinted in the game (roof and wall paint colours), crops the weatherboards clear of their painted band, packs
// the two grass tufts into one sheet, and prints each texture's mean colour for js/gfx/phototex.js (the shaders
// divide by it, so a texture adds grain without shifting the season's colours).
//   node tools/import-world-textures.mjs <folder with materials/ crops/ plants/>
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
import { ROOT } from './art-lib.mjs';
const sharp = createRequire(path.join(ROOT, 'package.json'))('sharp');
const SRC = process.argv[2]; if (!SRC) { console.error('Give the folder that holds materials/, crops/ and plants/.'); process.exit(1); }
const OUT = path.join(ROOT, 'assets/textures/world'); fs.mkdirSync(OUT, { recursive: true });
const webp = { quality: 80, effort: 6 };
const mean = async buf => { const s = await sharp(buf).removeAlpha().stats(); return s.channels.slice(0, 3).map(c => +(c.mean / 255).toFixed(3)); };
// Scale each channel so the texture averages `to` (0..1 per channel): the game's paint colour then lands true.
async function neutral(buf, to) { const m = await mean(buf); return sharp(buf).removeAlpha().linear(to.map((t, i) => t / Math.max(0.05, m[i])), [0, 0, 0]).toBuffer(); }
const read = f => sharp(path.join(SRC, f)).resize(512, 512).png().toBuffer();
// Level a ground texture: divide out its broad light and dark patches (a wide blur taken through the tile's wrap),
// keeping the clods, straw and stones. Without this the patches repeat with the tile and show from the air as a chequer.
async function level(buf, sigma = 40) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height;
  const tile = await sharp({ create: { width: W * 3, height: H * 3, channels: 3, background: '#000' } }).composite([0, 1, 2].flatMap(y => [0, 1, 2].map(x => ({ input: data, raw: { width: W, height: H, channels: 3 }, left: x * W, top: y * H })))).removeAlpha().raw().toBuffer();
  const low = await sharp(tile, { raw: { width: W * 3, height: H * 3, channels: 3 } }).blur(sigma).extract({ left: W, top: H, width: W, height: H }).removeAlpha().raw().toBuffer();
  const m = [0, 1, 2].map(c => { let t = 0; for (let i = c; i < data.length; i += 3) t += data[i]; return t / (W * H); }), out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(data[i] / Math.max(8, low[i]) * m[i % 3])));
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
const jobs = {
  'iron-galv': async () => neutral(await read('materials/galv-corrugated-512.webp'), [0.8, 0.82, 0.82]),
  'iron-old': async () => neutral(await read('materials/corrugated-iron-512.webp'), [0.78, 0.78, 0.76]),
  'iron-red': () => read('materials/red-corrugated-512.webp'),
  // Weatherboards: the rows either side of the painted band (through the tile's wrap), stretched back to a square.
  board: async () => {
    const src = await read('materials/cream-weatherboard-512.webp');
    const a = await sharp(src).extract({ left: 0, top: 266, width: 512, height: 246 }).toBuffer(), b = await sharp(src).extract({ left: 0, top: 0, width: 512, height: 146 }).toBuffer();
    const st = await sharp({ create: { width: 512, height: 392, channels: 3, background: '#fff' } }).composite([{ input: a, left: 0, top: 0 }, { input: b, left: 0, top: 246 }]).png().toBuffer();
    return neutral(await sharp(st).resize(512, 512, { fit: 'fill' }).png().toBuffer(), [0.9, 0.89, 0.86]);
  },
  'timber-grey': () => read('materials/grey-timber-512.webp'),
  post: () => read('materials/weathered-post-512.webp'),
  bark: () => read('materials/gum-bark-pale-512.webp'),
  drum: () => read('materials/rusted-drum-512.webp'),
  tilled: async () => level(await read('crops/tilled-soil-512.webp')),
  stubble: async () => level(await read('crops/straw-stubble-512.webp')),
  clay: async () => level(await read('materials/cracked-clay-512.webp')),
  gibber: async () => level(await read('materials/gibber-gravel-512.webp')),
  'red-dirt': async () => level(await read('materials/red-dirt-512.webp')),
};
const means = {};
for (const [name, job] of Object.entries(jobs)) { const buf = await job(); means[name] = await mean(buf); const out = await sharp(buf).webp(webp).toBuffer(); fs.writeFileSync(path.join(OUT, name + '.webp'), out); console.log(name.padEnd(12), (out.length / 1024).toFixed(0).padStart(4), 'KB'); }
// Grass tufts: dry on the left, green on the right, 256 px each, alpha kept.
// The clear pixels round each tuft are filled with the tuft's own colour (alpha kept), or the mipmaps would bleed a dark fringe in.
const tuft = async (f, fill) => { const src = sharp(path.join(SRC, f)).resize(256, 256, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }); const alpha = await src.clone().extractChannel(3).toBuffer(); const rgb = await src.clone().flatten({ background: fill }).removeAlpha().toBuffer(); return sharp(rgb).joinChannel(alpha).png().toBuffer(); };
const sheet = await sharp({ create: { width: 512, height: 256, channels: 4, background: { r: 201, g: 173, b: 110, alpha: 0 } } }).composite([{ input: await tuft('plants/dry-grass-tuft.webp', '#c9ad6e'), left: 0, top: 0 }, { input: await tuft('plants/green-grass-tuft.webp', '#8fae3f'), left: 256, top: 0 }]).webp({ quality: 82, alphaQuality: 90, effort: 6, exact: true }).toBuffer();
fs.writeFileSync(path.join(OUT, 'tufts.webp'), sheet); console.log('tufts'.padEnd(12), (sheet.length / 1024).toFixed(0).padStart(4), 'KB');
console.log('MEAN =', JSON.stringify(means));
