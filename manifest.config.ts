/**
 * Source of truth for manifest.json, rendered at build time.
 *
 * Google sign-in is shared: the project owner commits the extension's public
 * key and OAuth client IDs in monolith.config.json, so every copy built from
 * the repo has the same extension ID and "Sign in with Google" just works.
 * .env.local can override any value for a personal fork.
 * See docs/GOOGLE_OWNER_SETUP.md.
 */

/** monolith.config.json */
export interface SharedConfig {
  extensionKey?: string;
  googleClientId?: string;
  googleWebClientId?: string;
}

export interface BuildConfig {
  EXTENSION_KEY: string;
  VITE_GOOGLE_CLIENT_ID: string;
  VITE_GOOGLE_WEB_CLIENT_ID: string;
  /** Human-readable problems worth printing during the build. */
  warnings: string[];
}

const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Merge the committed shared config with personal .env(.local) overrides (env wins). */
export function resolveBuildConfig(shared: SharedConfig, env: Record<string, string | undefined>): BuildConfig {
  const pick = (envKey: string, sharedVal: unknown) => clean(env[envKey]) || clean(sharedVal);
  const out: BuildConfig = {
    EXTENSION_KEY: pick('EXTENSION_KEY', shared.extensionKey),
    VITE_GOOGLE_CLIENT_ID: pick('VITE_GOOGLE_CLIENT_ID', shared.googleClientId),
    VITE_GOOGLE_WEB_CLIENT_ID: pick('VITE_GOOGLE_WEB_CLIENT_ID', shared.googleWebClientId),
    warnings: [],
  };
  const envKey = clean(env.EXTENSION_KEY);
  if (envKey && clean(shared.extensionKey) && envKey !== clean(shared.extensionKey)) {
    out.warnings.push(
      'EXTENSION_KEY in .env.local overrides the shared key in monolith.config.json. ' +
        'Your extension ID differs from everyone else\'s, so Google sign-in needs your own OAuth client.',
    );
  }
  if ((out.VITE_GOOGLE_CLIENT_ID || out.VITE_GOOGLE_WEB_CLIENT_ID) && !out.EXTENSION_KEY) {
    out.warnings.push('A Google client ID is set but no extension key: the extension ID is not pinned, so sign-in will fail.');
  }
  return out;
}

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
