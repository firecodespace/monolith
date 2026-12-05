import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalize } from './settings';

describe('settings.normalize', () => {
  it('returns defaults for missing or garbage input', () => {
    expect(normalize(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalize('nope')).toEqual(DEFAULT_SETTINGS);
  });
  it('keeps valid values, clamps numbers, drops unknowns', () => {
    const s = normalize({ accent: '#FFFFFF', clock: { opacity: 500, style: 'frost' }, photo: { topics: ['lakes', 'mars'] }, extra: 1 });
    expect(s.accent).toBe('#FFFFFF');
    expect(s.clock).toEqual({ style: 'frost', color: '#FFFFFF', opacity: 100 });
    expect(s.photo.topics).toEqual(['lakes']);
    expect('extra' in s).toBe(false);
  });
});
