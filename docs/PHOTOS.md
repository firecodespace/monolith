# Background photos

Pick a source in **Customize → Background**.

| Source | Needs | Notes |
| --- | --- | --- |
| **Default** | nothing | One beautiful photo, bundled, works offline. |
| **Unsplash** | free API key | Curated, high quality. Choose topics. |
| **Pexels** | free API key | Large library, generous limits. Choose topics. |
| **My uploads** | nothing | Your own photos (up to 40), stored only on this device. |

## Getting a key

**Unsplash:** sign in at <https://unsplash.com/oauth/applications> → **New Application** →
accept the terms → name it (e.g. "My New Tab") → copy the **Access Key**.
Demo apps get 50 requests per hour; Monolith uses about one request per 10 photos.

**Pexels:** sign in at <https://www.pexels.com/api/new/> → fill the short form → copy the key.
200 requests per hour, 20,000 per month.

Paste the key in the drawer and press **Save**. Chrome asks once for permission
to talk to that site (the extension has no network access to it until you allow it).
The key is stored on this device only, in `chrome.storage.local`.

Prefer not to paste it? Put it in `.env.local` before building:

```ini
VITE_UNSPLASH_ACCESS_KEY=...
VITE_PEXELS_API_KEY=...
```

Don't share a build made that way: the key is inside it. (`npm run package` refuses to zip one.)

## How the pipeline works

```
open tab ─► show the current photo instantly (from cache, no network)
         └► is a new photo due? (every tab / hourly / daily)
              ├─ take the next one from a local queue
              ├─ queue low? fetch a batch in the background (10 from Unsplash, 40 from Pexels)
              └─ preload the next photo into the HTTP cache while the browser is idle
```

- **Never blocks the page.** The New Tab paints from the last photo; network work happens after.
- **Rate-limit safe.** Batches mean one API call feeds many tabs. A `403/429` pauses
  requests for 20 minutes; network errors back off for a minute; the current photo stays.
- **Broken images** are skipped automatically and the next one is shown.
- **Topics** are mixed: each batch picks one of your topics at random.
- **Credits:** the photographer and source are linked in the bottom corner, as both
  services require. For Unsplash, Monolith also reports each view through the API's
  `download_location` endpoint, as their guidelines ask.

## Auto colour

With **Auto** chosen for the clock colour or accent, Monolith samples each photo
(a 112 px thumbnail), groups its colours in the perceptual OKLab colour space, and
picks the most characterful colour family. It then re-lights that colour so it stays readable on
the interface. The result is cached per photo, so new tabs show it instantly.
The algorithm is in [`src/lib/palette.ts`](../src/lib/palette.ts).
