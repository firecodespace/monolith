#!/usr/bin/env node
/**
 * Zips dist/ into release/monolith-<version>.zip for "Load unpacked" or the
 * Chrome Web Store. Dependency-free: a minimal ZIP writer over node:zlib.
 *
 * Refuses to package a build that has API keys or a Google client baked in,
 * unless you pass --allow-secrets (for your own private copies only).
 */
import { deflateRawSync } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

let files;
try {
  files = walk(dist).sort();
} catch {
  console.error('dist/ not found. Run npm run build first.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
if (!process.argv.includes('--allow-secrets')) {
  const baked = [];
  if (manifest.oauth2) baked.push('Google OAuth client (oauth2)');
  if (manifest.key) baked.push('pinned extension key');
  // Photo API keys are compiled into JS when set in .env.local
  const envKeys = [];
  for (const line of (() => {
    try {
      return readFileSync(resolve(root, '.env.local'), 'utf8').split(/\r?\n/);
    } catch {
      return [];
    }
  })()) {
    const m = /^(VITE_(?:UNSPLASH_ACCESS_KEY|PEXELS_API_KEY))\s*=\s*(\S+)/.exec(line);
    if (m) envKeys.push(m);
  }
  const js = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const [, name, value] of envKeys) if (js.includes(value)) baked.push(name);
  if (baked.length) {
    console.error(`This build contains personal settings: ${baked.join(', ')}.
It is fine to load yourself, but do not share it. To zip it anyway: npm run package -- --allow-secrets`);
    process.exit(1);
  }
}

const local = [];
const central = [];
let offset = 0;
const dosTime = 0; // fixed timestamps: reproducible zips
const dosDate = (1 << 5) | 1; // 1980-01-01

for (const file of files) {
  const name = Buffer.from(relative(dist, file).split('\\').join('/'));
  const data = readFileSync(file);
  const deflated = deflateRawSync(data, { level: 9 });
  const store = deflated.length >= data.length;
  const body = store ? data : deflated;
  const crc = crc32(data);

  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0x0800, 6); // UTF-8 names
  lh.writeUInt16LE(store ? 0 : 8, 8);
  lh.writeUInt16LE(dosTime, 10);
  lh.writeUInt16LE(dosDate, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(body.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(name.length, 26);
  local.push(lh, name, body);

  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(20, 4);
  ch.writeUInt16LE(20, 6);
  ch.writeUInt16LE(0x0800, 8);
  ch.writeUInt16LE(store ? 0 : 8, 10);
  ch.writeUInt16LE(dosTime, 12);
  ch.writeUInt16LE(dosDate, 14);
  ch.writeUInt32LE(crc, 16);
  ch.writeUInt32LE(body.length, 20);
  ch.writeUInt32LE(data.length, 24);
  ch.writeUInt16LE(name.length, 28);
  ch.writeUInt32LE(offset, 42);
  central.push(ch, name);

  offset += lh.length + name.length + body.length;
}

const cd = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cd.length, 12);
end.writeUInt32LE(offset, 16);

const outDir = resolve(root, 'release');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, `monolith-${pkg.version}.zip`);
writeFileSync(out, Buffer.concat([...local, cd, end]));
console.log(`${relative(root, out)}  (${files.length} files, ${(statSync(out).size / 1024).toFixed(0)} kB)`);
