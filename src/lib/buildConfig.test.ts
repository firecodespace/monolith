import { describe, expect, it } from 'vitest';
import { buildManifest, resolveBuildConfig } from '../../manifest.config';

const shared = { extensionKey: 'SHAREDKEY', googleClientId: '1-a.apps.googleusercontent.com', googleWebClientId: '' };

describe('resolveBuildConfig', () => {
  it('uses the committed shared values when .env.local has nothing', () => {
    const c = resolveBuildConfig(shared, {});
    expect(c.EXTENSION_KEY).toBe('SHAREDKEY');
    expect(c.VITE_GOOGLE_CLIENT_ID).toBe('1-a.apps.googleusercontent.com');
    expect(c.warnings).toEqual([]);
  });

  it('lets .env.local override, and warns when the key differs', () => {
    const c = resolveBuildConfig(shared, { EXTENSION_KEY: 'MINE', VITE_GOOGLE_CLIENT_ID: '2-b.apps.googleusercontent.com' });
    expect(c.EXTENSION_KEY).toBe('MINE');
    expect(c.VITE_GOOGLE_CLIENT_ID).toBe('2-b.apps.googleusercontent.com');
    expect(c.warnings.join()).toMatch(/overrides the shared key/);
  });

  it('treats blank env values as unset', () => {
    expect(resolveBuildConfig(shared, { EXTENSION_KEY: '  ', VITE_GOOGLE_CLIENT_ID: '' }).EXTENSION_KEY).toBe('SHAREDKEY');
  });

  it('warns about a client ID without a pinned key', () => {
    expect(resolveBuildConfig({ googleClientId: 'x' }, {}).warnings.join()).toMatch(/no extension key/);
  });

  it('produces a manifest without key/oauth2 when nothing is configured', () => {
    const m = buildManifest({ version: '1.0.0', ...resolveBuildConfig({}, {}) });
    expect(m.key).toBeUndefined();
    expect(m.oauth2).toBeUndefined();
  });

  it('puts the shared key and Chrome client into the manifest', () => {
    const m = buildManifest({ version: '1.0.0', ...resolveBuildConfig(shared, {}) });
    expect(m.key).toBe('SHAREDKEY');
    expect(m.oauth2.client_id).toBe('1-a.apps.googleusercontent.com');
  });
});
