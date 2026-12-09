import type { DiningEvent } from '../../types';
import { DAY, HOUR, makeEvent, NOW } from '../__fixtures__/makeEvent';
import { findSimilarEvents } from '../similar';

const PARIS = { id: 1, name: 'Paris', country: 'France', timeZone: 'Europe/Paris' };
const LYON = { id: 2, name: 'Lyon', country: 'France', timeZone: 'Europe/Paris' };
const criteria = { type: 'dinner', cityId: PARIS.id, excludeId: 'full' };

const ev = (id: string, overrides: Partial<DiningEvent> = {}) =>
  makeEvent({ id, city: PARIS, type: 'dinner', startsAt: NOW + DAY, booked: 2, capacity: 6, ...overrides });

describe('findSimilarEvents', () => {
  it.each<[string, DiningEvent]>([
    ['the event itself', ev('full', { booked: 6 })],
    ['another type', ev('run', { type: 'run' })],
    ['another city', ev('lyon', { city: LYON })],
    ['a past event', ev('past', { startsAt: NOW - DAY })],
    ['a live event (already started)', ev('live', { startsAt: NOW - HOUR })],
    ['a cancelled event', ev('cancelled', { cancelled: true })],
    ['another full event', ev('also-full', { booked: 6, capacity: 6 })],
  ])('leaves out %s', (_, excluded) => {
    expect(findSimilarEvents([excluded, ev('ok')], criteria, NOW).map((e) => e.id)).toEqual(['ok']);
  });

  it('keeps unknown availability (it may have spots)', () => {
    expect(findSimilarEvents([ev('unknown', { booked: null })], criteria, NOW).map((e) => e.id)).toEqual(['unknown']);
  });

  it('lists the soonest first', () => {
    const events = [ev('later', { startsAt: NOW + 3 * DAY }), ev('soon', { startsAt: NOW + HOUR }), ev('mid')];
    expect(findSimilarEvents(events, criteria, NOW).map((e) => e.id)).toEqual(['soon', 'mid', 'later']);
  });

  it('is empty when nothing fits', () => {
    expect(findSimilarEvents([ev('full', { booked: 6 })], criteria, NOW)).toEqual([]);
  });
});
