import { describe, expect, it } from 'vitest';
import { localDate, mapEvent } from './google';

describe('Google event mapping', () => {
  it('parses all-day dates as local midnight', () => {
    const d = localDate('2026-12-05');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 5, 0]);
  });
  it('maps timed and all-day events', () => {
    const timed = mapEvent({ id: 'a', summary: 'Gym', start: { dateTime: '2026-12-05T18:30:00Z' }, end: { dateTime: '2026-12-05T20:00:00Z' } }, 'primary');
    expect(timed).toMatchObject({ title: 'Gym', allDay: false, id: 'primary:a' });
    const allDay = mapEvent({ id: 'b', summary: 'Hackathon', start: { date: '2026-12-05' }, end: { date: '2026-12-06' } }, 'primary');
    expect(allDay?.allDay).toBe(true);
  });
  it('drops cancelled, declined and malformed events', () => {
    expect(mapEvent({ id: 'c', status: 'cancelled', start: { dateTime: '2026-12-05T10:00:00Z' }, end: { dateTime: '2026-12-05T11:00:00Z' } }, 'p')).toBeNull();
    expect(mapEvent({ id: 'd', attendees: [{ self: true, responseStatus: 'declined' }], start: { dateTime: '2026-12-05T10:00:00Z' }, end: { dateTime: '2026-12-05T11:00:00Z' } }, 'p')).toBeNull();
    expect(mapEvent({ id: 'e', start: {}, end: {} }, 'p')).toBeNull();
  });
  it('titles untitled events', () => {
    expect(mapEvent({ id: 'f', start: { dateTime: '2026-12-05T10:00:00Z' }, end: { dateTime: '2026-12-05T11:00:00Z' } }, 'p')?.title).toBe('(No title)');
  });
});
