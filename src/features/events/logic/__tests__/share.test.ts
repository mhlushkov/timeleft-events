import { makeEvent } from '../__fixtures__/makeEvent';
import { formatEventDate } from '../format';
import { buildEventShare, getEventPath } from '../share';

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

describe('buildEventShare', () => {
  it('describes the event in its city time and ends with the given link', () => {
    const share = buildEventShare(makeEvent({ startsAt: STARTS_AT }), URL, 'en-GB');

    expect(share).toEqual({
      title: 'Dinner in Paris',
      message: [
        'Join me at this Timeleft dinner!',
        'Dinner in Paris, Le Marais',
        'Thu 10 Dec, 19:30 (Paris time)',
        URL,
      ].join('\n'),
    });
  });

  it('uses the link as given (Expo Go dev URL)', () => {
    const devUrl = 'exp://127.0.0.1:8081/--/event/evt_1';
    const { message } = buildEventShare(makeEvent(), devUrl, 'en-GB');
    expect(message.split('\n').at(-1)).toBe(devUrl);
  });

  it('omits the city time label when the time zone is unknown', () => {
    const event = makeEvent({ startsAt: STARTS_AT, city: { id: 99, name: 'Atlantis', country: 'Sea', timeZone: null } });
    const { message } = buildEventShare(event, URL, 'en-GB');

    expect(message.split('\n')[2]).toBe(formatEventDate(STARTS_AT, null, 'en-GB'));
  });

  it('warns when the event is cancelled', () => {
    const { message } = buildEventShare(makeEvent({ cancelled: true }), URL, 'en-GB');
    expect(message).toContain('Note: this event was cancelled.');
  });
});
