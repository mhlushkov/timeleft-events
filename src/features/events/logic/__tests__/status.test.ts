import { LIVE_WINDOW_MS } from '../../types';
import { HOUR, MINUTE, NOW, makeEvent } from '../__fixtures__/makeEvent';
import { getStatus, isCurrent } from '../status';

describe('getStatus', () => {
  it.each([
    ['1 minute before start', -MINUTE, 'upcoming'],
    ['exactly at start', 0, 'live'],
    ['+1h59', HOUR + 59 * MINUTE, 'live'],
    ['1ms before the window ends', LIVE_WINDOW_MS - 1, 'live'],
    ['exactly +2h', 2 * HOUR, 'past'],
    ['a week later', 7 * 24 * HOUR, 'past'],
  ])('%s → %s', (_label, elapsed, expected) => {
    expect(getStatus(makeEvent({ startsAt: NOW - elapsed }), NOW)).toBe(expected);
  });

  it.each([
    ['future', NOW + HOUR],
    ['live window', NOW - HOUR],
    ['past', NOW - 3 * HOUR],
  ])('cancelled stays cancelled (%s)', (_label, startsAt) => {
    expect(getStatus(makeEvent({ startsAt, cancelled: true }), NOW)).toBe('cancelled');
  });

  it('date wins: an event the server called "upcoming" but dated in the past is past', () => {
    // parseEvents drops the server status except `cancelled`, so only the date is left to decide.
    expect(getStatus(makeEvent({ startsAt: NOW - 3 * 24 * HOUR, cancelled: false }), NOW)).toBe('past');
  });
});

describe('isCurrent', () => {
  it('is true for upcoming and live, false once the window has passed', () => {
    expect(isCurrent(NOW + HOUR, NOW)).toBe(true);
    expect(isCurrent(NOW - HOUR, NOW)).toBe(true);
    expect(isCurrent(NOW - 2 * HOUR, NOW)).toBe(false);
  });
});
