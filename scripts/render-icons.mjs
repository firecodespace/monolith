#!/usr/bin/env node
/**
 * Renders the Monolith icon ("07" in frosted glass on black) to
 * public/icons/icon-{16,32,48,128,512}.png with headless Chrome.
 *
 *   npm run icons          (set CHROME_PATH if Chrome isn't found)
 *
 * How: the master is an SVG (below) using the clock's own font (Nunito,
 * embedded as a data URL) and an SVG filter for the frost material. It is
 * rendered once at 1024 px, then each size is a high-quality downscale of
 * that master, so lighting and grain look identical at every size. 16 and
 * 32 px use a simplified master (no grain, bolder, bigger digits) because
 * texture turns to mush in a browser tab.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'public/icons');
const MASTER = 1024;

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const hit = candidates.find((p) => p && existsSync(p));
  if (!hit) throw new Error('Chrome not found. Set CHROME_PATH to your Chrome/Chromium executable.');
  return hit;
}

const font = readFileSync(resolve(root, 'node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2')).toString('base64');

/** The icon. viewBox 512; `small` = tab-size variant. */
function iconSvg({ small }) {
  const size = small ? 352 : 312;
  const weight = small ? 900 : 800;
  // Nunito digits: cap height ≈ 0.705 em; centre them optically (a hair above centre).
  const baseline = 256 + (size * 0.705) / 2 - 4;
  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0A0C10"/>
      <stop offset="1" stop-color="#000000"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.46" r="0.5">
      <stop offset="0" stop-color="#5C7FC0" stop-opacity="${small ? 0 : 0.16}"/>
      <stop offset="1" stop-color="#5C7FC0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ice" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.97"/>
      <stop offset="0.45" stop-color="#E2ECFF" stop-opacity="${small ? 0.97 : 0.86}"/>
      <stop offset="1" stop-color="#A9C2EE" stop-opacity="${small ? 0.95 : 0.74}"/>
    </linearGradient>
    <filter id="frost" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
      <!-- frost grain: fine white speckle clipped to the glyphs -->
      <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="7" result="noise"/>
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.5 1.5 1.5 0 -2.2" result="speck"/>
      <feComposite in="speck" in2="SourceAlpha" operator="in" result="grainRaw"/>
      <feComponentTransfer in="grainRaw" result="grain"><feFuncA type="linear" slope="0.7"/></feComponentTransfer>
      <!-- rounded glass bevel: specular light off a blurred height map -->
      <feGaussianBlur in="SourceAlpha" stdDeviation="8" result="bump"/>
      <feSpecularLighting in="bump" surfaceScale="8" specularConstant="1.15" specularExponent="18" lighting-color="#FFFFFF" result="spec">
        <feDistantLight azimuth="235" elevation="44"/>
      </feSpecularLighting>
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn"/>
      <!-- cool shade along the lower/right inner edge: thickness of the glass -->
      <feOffset in="SourceAlpha" dx="-6" dy="-8" result="lifted"/>
      <feComposite in="SourceAlpha" in2="lifted" operator="out" result="rim"/>
      <feGaussianBlur in="rim" stdDeviation="3.5" result="rimSoft"/>
      <feFlood flood-color="#5D78AD" flood-opacity="0.6"/>
      <feComposite in2="rimSoft" operator="in"/>
      <feComposite in2="SourceAlpha" operator="in" result="shade"/>
      <!-- icy glow into the black -->
      <feGaussianBlur in="SourceAlpha" stdDeviation="${small ? 10 : 18}" result="glowBlur"/>
      <feFlood flood-color="#8FB6FF" flood-opacity="${small ? 0.22 : 0.34}"/>
      <feComposite in2="glowBlur" operator="in" result="glow"/>
      <feMerge>
        <feMergeNode in="glow"/>
        <feMergeNode in="SourceGraphic"/>
        <feMergeNode in="shade"/>
        ${small ? '' : '<feMergeNode in="grain"/>'}
        <feMergeNode in="specIn"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="512" height="512" rx="114" fill="url(#bg)"/>
  <rect width="512" height="512" rx="114" fill="url(#halo)"/>
  <rect x="1.5" y="1.5" width="509" height="509" rx="112.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="3"/>
  <text x="256" y="${baseline.toFixed(1)}" text-anchor="middle"
        font-family="IconNunito" font-weight="${weight}" font-size="${size}" letter-spacing="${small ? -6 : -10}"
        style="font-variant-numeric: tabular-nums"
        fill="url(#ice)" filter="url(#frost)">07</text>
</svg>`;
}

const page = (body, px) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: IconNunito; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 200 1000; }
html, body { margin: 0; background: transparent; overflow: hidden; }
.box { width: ${px}px; height: ${px}px; }
img { display: block; width: ${px}px; height: ${px}px; }
</style></head><body><div class="box">${body}</div>
<script>document.fonts.ready.then(() => document.body.dataset.ready = 1)</script></body></html>`;

const chrome = findChrome();
const work = mkdtempSync(join(tmpdir(), 'monolith-icons-'));

function shoot(html, px, file, scale = 1) {
  const src = join(work, `p${px}-${scale}.html`);
  writeFileSync(src, html);
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    `--force-device-scale-factor=${scale}`,
    `--window-size=${px},${px}`,
    '--virtual-time-budget=3000',
    `--user-data-dir=${join(work, 'profile')}`,
    `--screenshot=${file}`,
    pathToFileURL(src).href,
  ], { stdio: 'ignore' });
  if (!existsSync(file)) throw new Error(`Chrome did not write ${file}`);
}

try {
  mkdirSync(out, { recursive: true });
  // 1. masters at 1024 px (512 CSS px at 2x)
  const masters = {};
  for (const small of [false, true]) {
    const file = join(work, `master-${small ? 'small' : 'large'}.png`);
    shoot(page(iconSvg({ small }), MASTER / 2), MASTER / 2, file, 2);
    masters[small ? 'small' : 'large'] = readFileSync(file).toString('base64');
  }
  // 2. each size = downscale of the right master
  for (const px of [16, 32, 48, 128, 512]) {
    const master = px <= 32 ? masters.small : masters.large;
    const file = join(out, `icon-${px}.png`);
    shoot(page(`<img src="data:image/png;base64,${master}" alt="">`, px), px, file);
    console.log(`public/icons/icon-${px}.png`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
