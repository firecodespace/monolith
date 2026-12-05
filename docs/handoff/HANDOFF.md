# New Tab Workspace — build handoff for Claude Code

Build a **Chrome extension (Manifest V3)** that replaces the New Tab page with the design in `design/`. The design files are the source of truth for layout, colours, type, spacing and behaviour. Open them in a browser to look at them. They are written in a canvas-specific format (`<x-dc>`, `{{holes}}`, `<sc-for>`, `<sc-if>`), so **rebuild them as plain HTML/CSS/JS (or Vite + vanilla TS). Don't ship the format itself.**

## Files

| File | What it is |
| --- | --- |
| `design/Main.dc.html` | The New Tab screen (1440×900 reference). The markup and inline styles are exact; the `<script data-dc-script>` block at the bottom holds the logic: clock, focus timer, week strip, timeline layout, surface and clock styles. |
| `design/Menu.dc.html` | The Customize panel, a right-side drawer over the home screen. |
| `design/Surfaces.dc.html` | The four widget surface materials and their exact values. |
| `assets/mountain-wall.jpg` | Default/fallback background photo. |
| `design/tokens.json` | Design tokens (Xarch Labs design system). |

## Layout (from Main.dc.html)

- **Full-bleed background photo**, `object-fit: cover`, plus a legibility scrim: a radial darkening behind the clock and linear darkening at the top and bottom edges. Copy the exact gradient from Main.
- **Top left: focus tab.** One horizontal bar, 48px tall, containing play/pause · mode label + `MM:SS` · reset. Clicking the label cycles Focus 25 → Short break 5 → Long break 15. A 2px progress line runs along its bottom edge.
- **Top right:** "Next photo" icon button and the "Customize" button, which opens the drawer.
- **Centre: clock block.** `HH:MM` in **Nunito** (700 for liquid, 600 for the others), 196px. Under it, one line: rule · **Weekday** · D Month · Year · rule.
- **Bottom: week strip**, docked to the bottom edge. 24px side margins, top corners 8px, bottom corners square, no bottom border. It shows **7 days**: today −2 … today +4.
  - Compact day cards share the width equally and show weekday (DM Mono 11px), date (Nunito 32px) and up to 3 event dots.
  - The selected day (today by default) expands to 600px and shows a **compact timeline**: date block · optional all-day row · a **9-hour window** (today: starts 3h before now) with hour ticks, event bars placed by time in up to 2 lanes, and a white "now" line with a dot. Bars show the title only. Past = faded, live = accent fill, upcoming = light tint.
  - Clicking a compact day expands that day instead.
  - The design deliberately has **no** task counts, add-task field or other extra text here.

## Customize drawer (Menu.dc.html)

Tabs: All · Clock · Photo · Style · Widgets. All settings persist in `chrome.storage.sync`.

- **Clock:** style (Liquid glass / Frosty / Solid), colour (White, #E6F1FF, #1D6FFF, #202124), opacity 20–100%. The exact CSS for each style is in Main's `renderVals()` (liquid = gradient `background-clip:text` + 1px text stroke + drop-shadow; frosty = translucent text + a blurred duplicate behind; solid = flat rgba).
- **Photo:** source (Unsplash / Pexels / My uploads), topic chips (Mountains, Forests, Flora, Fauna, Lakes, Coastline), refresh interval (every tab / hourly / daily), dim slider.
- **Style:** widget surface (Frost / Light diffuser / Solid / Clear; values in Surfaces.dc.html), blur strength, layout presets, edit-layout mode.
- **Widgets:** on/off for the clock, focus tab, calendar strip and daily quote.
- **Accent:** #1D6FFF (default), #E6F1FF, #FFFFFF. On light accents, use #202124 text on accent fills.

## Data and integrations

- **New Tab override:** `"chrome_url_overrides": { "newtab": "newtab.html" }`.
- **Backgrounds:** Unsplash API (`/photos/random?query=<topics>&orientation=landscape`). Cache the next image ahead of time so new tabs open instantly; keep the bundled photo as an offline fallback. Show the photographer credit wherever Unsplash's API guidelines require it (e.g. a small hover-only line), and fire the download-tracking endpoint. Keep the API key out of the repo (options page or build-time env).
- **Google Calendar:** `chrome.identity.getAuthToken` with the scope `https://www.googleapis.com/auth/calendar.readonly`, then `events.list` on the primary calendar for the 7-day window (`singleEvents=true`, `orderBy=startTime`). All-day events go in the all-day row. Cache the results and refresh every 5 minutes or so.
- **Focus timer:** keep its state in `chrome.storage.local` so it survives opening new tabs, and use `chrome.alarms` to notify when a session ends.

## Fonts and tokens

Use **Nunito** (clock and numerals), **Inter** (UI text) and **DM Mono** (small uppercase labels). Bundle them locally: MV3's CSP blocks remote font CSS unless you allow it. Corner radius is 8px for cards and 6px for inner tiles. The base is dark charcoal (#202124) with translucent surfaces and a single accent colour.

## Suggested first prompt for Claude Code

> Read HANDOFF.md and the files in design/. Scaffold a Manifest V3 Chrome extension that recreates Main.dc.html as newtab.html in plain HTML/CSS/TS (Vite). Start with the static layout, clock, focus tab and week strip using mock events, then add settings storage, the Customize drawer, Unsplash backgrounds and Google Calendar.
