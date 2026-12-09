import { formatEventDate, formatLongDate, formatRelativeDay, formatTime, getEventDateParts } from '../format';

// 2026-12-10T18:30:00Z → 19:30 in Paris, 03:30 next day in Tokyo, 15:30 in São Paulo.
const STARTS_AT = Date.UTC(2026, 11, 10, 18, 30);

describe('formatEventDate', () => {
  it.each([
    ['Europe/Paris', 'Thu 10 Dec, 19:30'],
    ['Asia/Tokyo', 'Fri 11 Dec, 03:30'],
    ['America/Sao_Paulo', 'Thu 10 Dec, 15:30'],
  ])('shows local time in %s', (zone, expected) => {
    expect(formatEventDate(STARTS_AT, zone, 'en-GB')).toBe(expected);
  });

  it('falls back to the device zone when the zone is null', () => {
    const device = new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(STARTS_AT);
    expect(formatEventDate(STARTS_AT, null, 'en-GB')).toBe(device);
  });

  it('falls back to the device zone for an invalid zone instead of throwing', () => {
    expect(formatEventDate(STARTS_AT, 'Not/AZone', 'en-GB')).toBe(formatEventDate(STARTS_AT, null, 'en-GB'));
  });
});

describe('getEventDateParts', () => {
  it.each([
    ['Europe/Paris', { weekday: 'Thu', day: '10', month: 'Dec', time: '19:30' }],
    ['Asia/Tokyo', { weekday: 'Fri', day: '11', month: 'Dec', time: '03:30' }],
    ['America/Sao_Paulo', { weekday: 'Thu', day: '10', month: 'Dec', time: '15:30' }],
  ])('splits the local start in %s', (zone, expected) => {
    expect(getEventDateParts(STARTS_AT, zone, 'en-GB')).toEqual(expected);
  });

  it('uses a 24-hour clock, midnight as 00', () => {
    // 23:00 UTC = 00:00 in Paris (UTC+1 in December).
    expect(getEventDateParts(Date.UTC(2026, 11, 10, 23, 0), 'Europe/Paris', 'en-GB').time).toBe('00:00');
  });

  it('does not use formatToParts (it drops hour/minute on iOS in Expo Go)', () => {
    const spy = jest.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementation(() => {
      throw new Error('formatToParts must not be used');
    });
    try {
      expect(getEventDateParts(STARTS_AT, 'Europe/Lisbon', 'en-GB')).toEqual({
        weekday: 'Thu',
        day: '10',
        month: 'Dec',
        time: '18:30',
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('falls back to the device zone for an invalid zone instead of throwing', () => {
    expect(getEventDateParts(STARTS_AT, 'Not/AZone', 'en-GB')).toEqual(getEventDateParts(STARTS_AT, null, 'en-GB'));
  });
});

describe('formatLongDate', () => {
  it.each([
    ['Europe/Paris', 'Thursday, 10 December'],
    ['Asia/Tokyo', 'Friday, 11 December'],
  ])('uses the calendar day in %s', (zone, expected) => {
    expect(formatLongDate(STARTS_AT, zone, 'en-GB')).toBe(expected);
  });
});

describe('formatTime', () => {
  it('is the 24-hour start time in the zone', () => {
    expect(formatTime(STARTS_AT, 'America/Sao_Paulo', 'en-GB')).toBe('15:30');
  });
});

describe('formatRelativeDay', () => {
  const HOUR = 60 * 60 * 1000;
  // NOW: Thu 10 Dec 2026, 12:00 UTC (13:00 in Paris, 21:00 in Tokyo).
  const NOW = Date.UTC(2026, 11, 10, 12, 0);

  it.each<[string, number, string, string]>([
    ['later today', NOW + 3 * HOUR, 'Europe/Paris', 'Today'],
    ['tomorrow', NOW + 24 * HOUR, 'Europe/Paris', 'Tomorrow'],
    ['in 3 days', NOW + 3 * 24 * HOUR, 'Europe/Paris', 'In 3 days'],
    ['yesterday', NOW - 24 * HOUR, 'Europe/Paris', 'Yesterday'],
    ['5 days ago', NOW - 5 * 24 * HOUR, 'Europe/Paris', '5 days ago'],
    // 4 hours ahead is 01:00 on Friday in Tokyo: a calendar day, not 24 hours.
    ['past midnight in the city', NOW + 4 * HOUR, 'Asia/Tokyo', 'Tomorrow'],
  ])('%s', (_, startsAt, zone, expected) => {
    expect(formatRelativeDay(startsAt, NOW, zone)).toBe(expected);
  });
});
