import type { DiningEvent } from '../../types';
import { DAY, HOUR, makeEvent, NOW } from '../__fixtures__/makeEvent';
import { buildEventShare, getEventPath, getShareMode, type ShareMode } from '../share';

// 2026-12-10T18:30:00Z → 19:30 in Paris.
const STARTS_AT = Date.UTC(2026, 11, 10, 18, 30);
const URL = 'timeleftevents://event/evt_1';

describe('getEventPath', () => {
  it.each([
    ['evt_1', 'event/evt_1'],
    ['evt 2/x', 'event/evt%202%2Fx'],
  ])('builds the path for %j', (id, expected) => {
    expect(getEventPath(id)).toBe(expected);
  });
});

describe('getShareMode', () => {
  it.each<[string, Partial<DiningEvent>, ShareMode | null]>([
    ['spots left: invite', { booked: 2, capacity: 6 }, 'invite'],
    ['availability unknown: invite', { booked: null }, 'invite'],
    ['live with spots: invite', { startsAt: NOW - HOUR }, 'invite'],
    ['full: shareable as full', { booked: 6, capacity: 6 }, 'full'],
    ['past: no share', { startsAt: NOW - DAY }, null],
    ['cancelled: no share', { cancelled: true }, null],
    ['cancelled and full: no share', { cancelled: true, booked: 6, capacity: 6 }, null],
  ])('%s', (_, overrides, expected) => {
    expect(getShareMode(makeEvent(overrides), NOW)).toBe(expected);
  });
});

describe('buildEventShare', () => {
  it('spots left: a neutral "check out" (we do not know if the sharer booked), in city time', () => {
    const share = buildEventShare(makeEvent({ startsAt: STARTS_AT }), 'invite', URL, 'en-GB');

    expect(share).toEqual({
      title: 'Dinner in Paris',
      message: ['Check out this dinner in Paris, Thu 10 Dec 19:30 (Paris time)', URL].join('\n'),
    });
    expect(share.message).not.toMatch(/join me/i);
  });

  it('full: says so and points to more events', () => {
    const { message } = buildEventShare(makeEvent({ startsAt: STARTS_AT, booked: 6, capacity: 6 }), 'full', URL, 'en-GB');

    expect(message).toBe(
      ['This dinner in Paris on Thu 10 Dec 19:30 (Paris time) is full, but more Timeleft events are coming up.', URL].join(
        '\n',
      ),
    );
  });

  it('uses the link as given (Expo Go dev URL)', () => {
    const devUrl = 'exp://127.0.0.1:8081/--/event/evt_1';
    const { message } = buildEventShare(makeEvent(), 'invite', devUrl, 'en-GB');
    expect(message.split('\n').at(-1)).toBe(devUrl);
  });

  it('omits the city time label when the time zone is unknown', () => {
    const event = makeEvent({ startsAt: STARTS_AT, city: { id: 99, name: 'Atlantis', country: 'Sea', timeZone: null } });
    const { message } = buildEventShare(event, 'invite', URL, 'en-GB');

    expect(message).not.toContain('time)');
    expect(message).toMatch(/^Check out this dinner in Atlantis, \w{3} \d{1,2} \w{3} \d{2}:\d{2}$/m);
  });
});
