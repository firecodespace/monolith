# Privacy

Monolith has **no server, no analytics, no tracking and no ads**. It is a page that runs
entirely in your browser.

## What is stored, and where

| Data | Where | Leaves your device? |
| --- | --- | --- |
| Your settings | `chrome.storage.sync` | Synced by Chrome across your own signed-in browsers |
| Unsplash / Pexels API keys | `chrome.storage.local` | Only to Unsplash / Pexels, to authenticate requests |
| Uploaded photos | IndexedDB in the extension | Never |
| Cached calendar events | `chrome.storage.local` | Never |
| Google access token | Chrome's identity store / session storage | Only to Google's Calendar API |

## Network requests

Monolith only contacts:

- **Google** (`googleapis.com`, `accounts.google.com`): only if you connect Google Calendar.
  Read-only calendar access (`calendar.readonly`).
- **Unsplash** (`api.unsplash.com`, `images.unsplash.com`): only if you choose Unsplash photos.
- **Pexels** (`api.pexels.com`, `images.pexels.com`): only if you choose Pexels photos.

The default photo and all fonts are bundled, so a default install makes no network
requests at all.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Save your settings and caches |
| `alarms` | Refresh your calendar every 15 minutes |
| `identity` | Google sign-in for Calendar |
| Unsplash / Pexels hosts (optional) | Requested only when you pick that photo source |

## Removing your data

Disconnect Google in **Customize → Google Calendar** (this revokes the token).
Removing the extension deletes everything it stored.
