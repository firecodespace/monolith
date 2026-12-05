// Generates the extension icons (public/icons/icon-{16,32,48,128}.png) with no
// dependencies: an Electric Blue rounded tile with a white clock face.
// Run with `npm run icons`; the output is committed.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const BLUE = [0x1d, 0x6f, 0xff];
const WHITE = [0xff, 0xff, 0xff];
const SS = 4; // supersampling per axis

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

// Shape sampled in a unit square (0..1). Returns [rgb, alpha] at a point.
function sample(x, y) {
  const r = 0.22; // corner radius
  const qx = Math.max(Math.abs(x - 0.5) - (0.5 - r), 0);
  const qy = Math.max(Math.abs(y - 0.5) - (0.5 - r), 0);
  if (Math.hypot(qx, qy) > r) return null; // outside the tile
  const dx = x - 0.5, dy = y - 0.5;
  const d = Math.hypot(dx, dy);
  const ring = d > 0.27 && d < 0.33;
  // hands: 12 o'clock and 3 o'clock
  const hand1 = Math.abs(dx) < 0.035 && dy < 0.02 && dy > -0.2;
  const hand2 = Math.abs(dy) < 0.035 && dx > -0.02 && dx < 0.15;
  return ring || hand1 || hand2 ? WHITE : BLUE;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0; // filter: none
    for (let px = 0; px < size; px++) {
      let rs = 0, gs = 0, bs = 0, hits = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const c = sample((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size);
          if (!c) continue;
          rs += c[0]; gs += c[1]; bs += c[2]; hits++;
        }
      const o = py * (size * 4 + 1) + 1 + px * 4;
      if (hits) {
        raw[o] = Math.round(rs / hits);
        raw[o + 1] = Math.round(gs / hits);
        raw[o + 2] = Math.round(bs / hits);
      }
      raw[o + 3] = Math.round((hits / (SS * SS)) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
for (const s of SIZES) {
  writeFileSync(new URL(`../public/icons/icon-${s}.png`, import.meta.url), png(s));
}
console.log(`icons: ${SIZES.join(', ')} px`);
