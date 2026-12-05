/**
 * Source of truth for manifest.json. Rendered at build time so that
 * per-user values (pinned extension key, Google OAuth client ID) come from
 * .env.local instead of being committed. See docs/GOOGLE_CALENDAR.md.
 */
export interface ManifestEnv {
  version: string;
  /** Public key (base64 DER). Pins the extension ID so OAuth redirect/client binding is stable. */
  EXTENSION_KEY?: string;
  /** OAuth client of type "Chrome extension", enables chrome.identity.getAuthToken. */
  VITE_GOOGLE_CLIENT_ID?: string;
}

export function buildManifest(env: ManifestEnv) {
  const manifest: Record<string, unknown> = {
    manifest_version: 3,
    name: 'Monolith — New Tab',
    short_name: 'Monolith',
    version: env.version,
    description: 'A calm, customizable New Tab: a liquid-glass clock, your week from Google Calendar, and beautiful photos.',
    minimum_chrome_version: '120',
    chrome_url_overrides: { newtab: 'newtab.html' },
    background: { service_worker: 'background.js', type: 'module' },
    // identity: Google sign-in. storage/alarms: settings and background calendar refresh.
    permissions: ['storage', 'alarms', 'identity'],
    // Requested only when you pick Unsplash or Pexels as the photo source.
    optional_host_permissions: ['https://api.unsplash.com/*', 'https://api.pexels.com/*'],
    icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
  };
  if (env.EXTENSION_KEY) manifest.key = env.EXTENSION_KEY;
  if (env.VITE_GOOGLE_CLIENT_ID) {
    manifest.oauth2 = { client_id: env.VITE_GOOGLE_CLIENT_ID, scopes: ['https://www.googleapis.com/auth/calendar.readonly'] };
  }
  return JSON.parse(JSON.stringify(manifest)); // drops undefined
}
