# Customizing the code

Everything here is a small, focused change. Run `npm run dev` and open
<http://localhost:5173/newtab.html> to see edits live (sample calendar data,
`localStorage` instead of `chrome.storage`). Use `npm run watch` + reloading
the extension when you touch anything `chrome.*`.

Handy dev URLs:

- `?drawer` opens the Customize drawer on load
- `?settings={"clock":{"style":"solid"},"layout":"compact"}` applies settings for this load

## Recipes

| I want to… | Edit |
| --- | --- |
| Change the default look for new installs | `DEFAULT_SETTINGS` in `src/lib/settings.ts` |
| Add clock colour presets | `CLOCK_PALETTES` in `src/lib/settings.ts` (per style) |
| Add accent presets | `ACCENT_PRESETS` in `src/lib/settings.ts` |
| Tune liquid glass (refraction, tint, brightness) | `clockPaint()` in `src/clock/paint.ts` |
| Change the glass lens shape or bevel | `lensShift()` / `buildGlassMaps()` in `src/clock/maps.ts` |
| Change the clock font or weight | `CLOCK_WEIGHT` in `src/clock/paint.ts`, font family (`FAMILY`) in `src/clock/GlassText.tsx` + `styles.css` |
| Change panel materials (frost, diffuser…) | `SURFACES` in `src/lib/theme.ts` |
| Change the bundled photo | replace `src/assets/mountain-wall.jpg` (and `BUNDLED` colour in `src/photos/engine.ts`) |
| Add a photo topic | add `{ id, label, query }` to `TOPIC_GROUPS` in `src/lib/settings.ts` (`query` is what Unsplash/Pexels are searched for) |
| Add a photo source | implement `PhotoProvider` (`src/photos/types.ts`) and add it to `PROVIDERS` in `src/photos/providers.ts`, plus `PhotoSource` in settings |
| Tune Auto colour | `accentScore()` / `paletteFromClusters()` in `src/lib/palette.ts` |
| Change the date format | `src/widgets/DateBlock.tsx` |
| Change how many days the week strip shows | `visibleOffsets()` in `src/widgets/WeekStrip.tsx` |
| Change colours, spacing, fonts | CSS variables at the top of `src/newtab/styles.css` |
| Rename the extension | `name` in `manifest.config.ts` |

## Adding a setting

1. Add the field to `Settings` and `DEFAULT_SETTINGS` in `src/lib/settings.ts`.
2. Validate it in `normalize()`. Stored settings are untrusted; a bad value must fall back to the default.
3. Read it via `settings.value` in your widget; write it with `updateSettings()` from the drawer.

Old settings keep working because `normalize()` fills in anything missing.

## Adding a widget

1. Create `src/widgets/MyWidget.tsx` (a Preact component; read settings from `settings.value`).
2. Add an id to `WidgetId` and `widgets` in `src/lib/settings.ts`, and a row in `WIDGETS` in
   `src/drawer/CustomizeDrawer.tsx` so it can be toggled.
3. Place it in `src/newtab/App.tsx`, wrapped in `<Boundary name="my-widget">` so a bug in it
   can never blank the page.
4. Use `class="surface"` for a panel that follows the chosen widget material.

## Design source

The original design files are in [`docs/handoff/`](handoff/HANDOFF.md).
