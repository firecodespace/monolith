# Monolith — New Tab workspace

A Chrome (Manifest V3) extension that replaces the New Tab page with a calm,
customizable workspace: a big clock, a focus timer, and your week at a glance
over a full-bleed photo. The design source of truth lives in
[`docs/handoff/`](docs/handoff/HANDOFF.md).

## Quick start

```bash
npm install
npm run build        # typecheck + production build into dist/
```

Load it in Chrome: `chrome://extensions` → enable **Developer mode** →
**Load unpacked** → select `dist/`. Open a new tab.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR. Open <http://localhost:5173/newtab.html>. Runs outside the extension: storage falls back to `localStorage`, there are no alarms or notifications. Fastest loop for UI work. |
| `npm run watch` | Rebuilds `dist/` on every change (unminified, with sourcemaps). Hit reload on the extension card, then open a new tab. Use this for anything that touches `chrome.*`. |
| `npm test` | Vitest unit tests for the pure logic (timer, week layout, settings). |
| `npm run typecheck` | `tsc --noEmit`, strict. |
| `npm run icons` | Regenerates `public/icons/*.png` (no dependencies). |

## Tech stack, and why

| Choice | Why |
| --- | --- |
| **Manifest V3** | Required for Chrome Web Store, and the only supported model going forward. `chrome_url_overrides.newtab` swaps the page. |
| **Vite** | Fast dev server plus a Rollup build that gives us exactly two entries (`newtab.html`, `background.js`) and zero inline scripts, so we stay inside MV3's default CSP with no `unsafe-*` exceptions. No extension-specific plugin: the manifest is a static file in `public/`, which is one less moving part to break across Vite majors. |
| **Preact + @preact/signals** | The handoff suggested vanilla TS. The widgets are stateful UI (drawer with ~30 controls, a timeline, a timer), and hand-writing DOM diffing for that costs more than the ~5 kB gzip Preact does. Signals give fine-grained updates: the clock ticks once a minute without re-rendering the drawer, and theme changes are CSS-variable writes, not re-renders. The whole page JS is ~16 kB gzip. |
| **TypeScript (strict, `noUncheckedIndexedAccess`)** | Settings and calendar data cross trust boundaries (sync storage, Google APIs). Types plus runtime `normalize()` at every boundary mean bad stored data can't break the page. |
| **Fontsource (self-hosted fonts)** | Nunito / Inter / Space Grotesk (variable) and DM Mono ship inside the extension: no remote CSS (MV3 CSP), no network on New Tab, works offline. Unicode-range subsets mean only Latin is ever loaded. |
| **chrome.storage.sync / .local** | Settings roam with the Chrome profile (`sync`, debounced to respect its write quota). Timer and caches are device-local (`local`). |
| **Vitest** | The interesting logic (timer maths, timeline lane layout, settings migration) is written as pure functions and tested without a browser. |

## Architecture

```
src/
  newtab/        main.tsx (boot), App.tsx (shell), styles.css
  widgets/       Clock, FocusTab, WeekStrip + weekLayout.ts (pure layout engine)
  drawer/        CustomizeDrawer: every setting, writes through updateSettings()
  calendar/      CalendarProvider interface, mock provider, events store
  lib/
    storage.ts   chrome.storage wrapper with localStorage fallback for `vite dev`
    settings.ts  schema, defaults, normalize(), signal store, sync + snapshot
    theme.ts     surface materials, clock styles, accent ink -> CSS variables
    timer.ts     pure focus-timer state machine (timestamp-based)
    timerStore.ts  timer signal, persistence, chrome.alarms scheduling
    time.ts      shared minute clock, date helpers
  background/    MV3 service worker: fires the end-of-session notification
```

Decisions worth knowing about:

- **No flash on new tab.** `chrome.storage` is async, so the page boots from a
  synchronous `localStorage` snapshot of the last settings, paints, then
  reconciles with `storage.sync`. The New Tab opens already themed.
- **The timer stores `endsAt`, not a counter.** Every tab, and the service
  worker, derives the same remaining time from one timestamp. It survives
  closing tabs, the service worker being killed, and sleep. A `chrome.alarms`
  alarm fires the notification even when no New Tab is open.
- **One minute-aligned clock for the whole page.** No per-second work unless
  the focus timer is running.
- **Widgets read state, never fetch it.** The week strip only knows
  `CalendarProvider`. Google Calendar plugs in without touching the UI; so
  could an ICS feed later.
- **Theme = CSS custom properties** on `<html>` (`--accent`, `--surf-*`, …).

## Status

**Milestone 1 — done (this commit)**
- Pixel port of `Main.dc.html`: photo + scrim + dim, focus tab, clock (liquid /
  frosty / solid), date line, 7-day week strip with expanding day timeline,
  lanes, now line, past/live/upcoming states (sample events).
- Customize drawer from `Menu.dc.html`, all tabs. Live and persisted: clock
  style / colour / opacity, dim, surface material, blur, accent, widget
  toggles. Escape and scrim close it; focus moves in and back.
- Focus timer persisted across tabs, with an alarm and notification.

**Milestone 2 — backgrounds**
- Unsplash provider (`/photos/random`, topics from settings), next-image
  prefetch into Cache Storage so tabs open instantly, refresh policy (every
  tab / hourly / daily), the "Next photo" button, hover-only attribution and
  the download-tracking ping per Unsplash guidelines. API key from an options
  page, never in the repo. Bundled photo stays as the offline fallback.
- "My uploads": images stored in IndexedDB. Pexels behind the same provider
  interface.

**Milestone 3 — Google Calendar**
- `chrome.identity.getAuthToken` with `calendar.readonly`, `events.list` on
  the primary calendar for the 7-day window, cached in `storage.local`, polled
  every ~5 min via `chrome.alarms`. Needs a pinned extension `key` in the
  manifest and an OAuth client ID in Google Cloud.

**Milestone 4 — modular layout**
- Widget registry and the grid editor ("Edit layout — drag & resize"),
  layout presets (Centred / Side columns / Minimal; Minimal currently hides
  the date line), plus new widgets: shortcuts, to-dos, daily quote.
