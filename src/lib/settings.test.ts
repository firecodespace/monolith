import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, TOPICS, TOPIC_GROUPS, normalize, topicQuery } from './settings';

describe('settings.normalize', () => {
  it('returns defaults for missing or garbage input', () => {
    expect(normalize(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalize('nope')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values, clamps numbers, drops unknowns', () => {
    const s = normalize({ accent: '#abcdef', clock: { opacity: 500, size: 10, style: 'frost' }, photo: { topics: ['lakes', 'mars'] }, extra: 1 });
    expect(s.accent).toBe('#ABCDEF');
    expect(s.clock.opacity).toBe(100);
    expect(s.clock.size).toBe(60);
    expect(s.photo.topics).toEqual(['lakes']);
    expect('extra' in s).toBe(false);
  });

  it('migrates v1 settings', () => {
    const s = normalize({ clock: { style: 'solid', color: '#1D6FFF' }, layout: 'columns', photo: { source: 'mine' }, widgets: { timer: true } });
    expect(s.v).toBe(2);
    expect(s.clock.colors.solid).toBe('#1D6FFF');
    expect(s.clock.colors.liquid).toBe('#FFFFFF');
    expect(s.layout).toBe('default');
    expect(s.photo.source).toBe('uploads');
    expect('timer' in s.widgets).toBe(false);
  });

  it('rejects malformed colours', () => {
    expect(normalize({ accent: 'red' }).accent).toBe(DEFAULT_SETTINGS.accent);
    expect(normalize({ accent: '#12345' }).accent).toBe(DEFAULT_SETTINGS.accent);
  });
});

import { formatTime } from './time';
describe('formatTime', () => {
  it('formats 24-hour and 12-hour times', () => {
    const d = new Date(2026, 11, 5, 19, 4);
    expect(formatTime(d, false)).toBe('19:04');
    expect(formatTime(d, true)).toBe('7:04');
    expect(formatTime(new Date(2026, 11, 5, 0, 30), true)).toBe('12:30');
    expect(formatTime(new Date(2026, 11, 5, 0, 30), false)).toBe('00:30');
  });
});

describe('photo topics', () => {
  it('has unique ids, each with a search query', () => {
    expect(new Set(TOPICS).size).toBe(TOPICS.length);
    for (const g of TOPIC_GROUPS) for (const t of g.topics) expect(topicQuery(t.id)).toBe(t.query);
  });

  it('still accepts topics saved by older versions', () => {
    const old = ['mountains', 'forests', 'flora', 'fauna', 'lakes', 'coastline'];
    expect(normalize({ photo: { topics: old } }).photo.topics.sort()).toEqual([...old].sort());
  });

  it('keeps new multi-word topics', () => {
    expect(normalize({ photo: { topics: ['night-sky', 'city-nights', 'skylines'] } }).photo.topics).toEqual(['night-sky', 'skylines', 'city-nights']);
  });
});
