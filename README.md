<img src="public/icons/icon-512.png" width="96" alt="Monolith icon: 07 in frosted glass" />

# Monolith — New Tab

A calm, customizable New Tab page for Chrome. A liquid-glass clock floats over a
beautiful photo, your week from Google Calendar sits along the bottom, and
everything else stays out of the way.

- **Clock in three materials:** real refractive **liquid glass**, **frosted glass** or **solid**,
  in any colour (each colour is adapted to suit the material), any size, 12 or 24 hour.
- **Auto colour:** accent and clock colour can follow each photo, picked by a perceptual palette algorithm.
- **Backgrounds:** a built-in photo, **Unsplash**, **Pexels** or **your own uploads**, by topic,
  changing every tab, hourly or daily.
- **Your week:** Google Calendar events on a 7-day strip with a timeline for today.
- **Layouts:** Default, Minimal (clock + week) and Compact (small clock + date rail).
- **Private by design:** no servers, no analytics. Settings live in your browser.
- **Light:** about 20 kB of JavaScript (gzip), fonts bundled, works offline.

---

## Install

### Option A: download a release (2 minutes, no tools needed)

1. Download `monolith-x.y.z.zip` from the [Releases](../../releases) page and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder. Open a new tab.

Release builds include everything except Google Calendar, because Google sign-in
needs an OAuth client tied to *your* copy of the extension. If you want your
calendar, use Option B.

### Option B: build your own copy (10 minutes, needed for Google Calendar)

You need [Node.js](https://nodejs.org) 20 or newer and Git.

```bash
git clone https://github.com/firecodespace/monolith.git
cd monolith
npm install
npm run setup     # pins your extension ID and creates .env.local
npm run build     # outputs dist/
```

Then in `chrome://extensions` → **Developer mode** → **Load unpacked** → pick `dist/`.
The ID on the card should match the one `npm run setup` printed.

**Connect Google Calendar:** follow [docs/GOOGLE_CALENDAR.md](docs/GOOGLE_CALENDAR.md)
(create a free Google Cloud OAuth client, paste its ID into `.env.local`, rebuild).

**Photos from Unsplash or Pexels:** open **Customize** (top-right icon) → **Background**,
pick a source and paste a free API key. Details in [docs/PHOTOS.md](docs/PHOTOS.md).

> Works in Chrome, Edge, Brave, Arc and other Chromium browsers. Google sign-in outside
> Chrome needs one extra OAuth client; see the calendar guide.

### Updating

```bash
git pull
npm install
npm run build
```

Then click the reload icon on the extension card. Your settings are kept.

---

## Using it

Everything is in **Customize** (the sliders icon, top right). One scrolling panel:

| Panel | What you can change |
| --- | --- |
| **Clock** | Liquid glass / Frosted / Solid, 24 h or 12 h, size |
| **Colour and effects** | Colour (Auto from the photo, presets per style, or any colour), opacity, shadow, glow, backing plate |
| **Layout** | Default, Minimal, Compact |
| **Background** | Source, topics, how often it changes, dim |
| **Widgets** | Surface material for panels, blur, show or hide clock, date and week |
| **Google Calendar** | Sign in, sync now, disconnect |
| **Accent** | Highlight colour for today and events: Auto from the photo, presets, or any colour |

Settings sync across your computers through your Chrome profile. Uploaded photos
and API keys stay on the device where you added them.

---

## Make it yours

The code is small and built to be changed. Start with
[docs/CUSTOMIZING.md](docs/CUSTOMIZING.md): where the colours, fonts, layouts,
photo topics and clock materials live, and how to add a widget.

```bash
npm run dev       # live preview at http://localhost:5173/newtab.html (mock data)
npm run watch     # rebuilds dist/ on save; reload the extension to test chrome.* APIs
npm test          # unit tests
```

| Command | What it does |
| --- | --- |
| `npm run setup` | Creates `.keys/monolith.pem` and `.env.local`, prints your extension ID |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run dev` | Vite dev server with hot reload, runs outside the extension with sample events |
| `npm run watch` | Development build of `dist/` on every save |
| `npm test` | Vitest unit tests |
| `npm run package` | Zips `dist/` into `release/` (refuses builds that contain your personal keys) |
| `npm run icons` | Re-renders the icons from the design in `scripts/render-icons.mjs` (needs Chrome; set `CHROME_PATH` if not found) |

## How it works

```
src/
  newtab/      boot (main.tsx), page shell (App.tsx), styles.css
  widgets/     Clock, DateBlock, WeekStrip (+ pure lane layout), Backdrop
  clock/       liquid-glass renderer: SDF lens maps (maps.ts), colour→material (paint.ts), SVG filter (GlassText.tsx)
  drawer/      Customize panel and its controls
  photos/      Unsplash + Pexels providers, uploads (IndexedDB), rotation engine
  calendar/    Google sign-in, sync and cache, mock data
  background/  service worker: refreshes the calendar every 15 minutes
  lib/         settings (schema + migration), storage, colour, time, viewport
manifest.config.ts   manifest.json is generated at build time from this + .env.local
```

- **Stack:** Manifest V3, Vite, TypeScript (strict), Preact + signals, Vitest. No runtime
  dependencies beyond Preact and self-hosted fonts.
- **Liquid glass:** the time is rendered to a canvas, turned into a distance field, and
  used to build a displacement map with a real convex-lens profile and Snell refraction,
  plus chromatic aberration and a specular rim. An SVG filter bends the actual photo
  behind the digits. No WebGL, no per-frame work: maps are rebuilt only when the time changes.
- **Fail-safe:** every widget has its own error boundary; stored data is validated on read;
  the page paints instantly from a local snapshot and never waits on the network; photo
  and calendar failures fall back to the last good result.

## Privacy

Monolith has no server and collects nothing. See [PRIVACY.md](PRIVACY.md).

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled photo and fonts keep their own licences (Unsplash licence, SIL OFL).
