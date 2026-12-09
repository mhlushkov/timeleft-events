import { DAY, HOUR, NOW, makeEvent } from '../__fixtures__/makeEvent';
import { sortEvents } from '../sort';

describe('sortEvents', () => {
  describe('date', () => {
    it('upcoming/live soonest first, then past most recent first', () => {
      const events = [
        makeEvent({ id: 'past-old', startsAt: NOW - 5 * DAY }),
        makeEvent({ id: 'upcoming-far', startsAt: NOW + 5 * DAY }),
        makeEvent({ id: 'live', startsAt: NOW - HOUR }),
        makeEvent({ id: 'past-recent', startsAt: NOW - 3 * HOUR }),
        makeEvent({ id: 'upcoming-soon', startsAt: NOW + HOUR }),
      ];
      expect(sortEvents(events, 'date', NOW).map((e) => e.id)).toEqual([
        'live',
        'upcoming-soon',
        'upcoming-far',
        'past-recent',
        'past-old',
      ]);
    });

    it('does not mutate the input', () => {
      const events = [makeEvent({ id: 'b', startsAt: NOW + 2 * DAY }), makeEvent({ id: 'a', startsAt: NOW + DAY })];
      sortEvents(events, 'date', NOW);
      expect(events.map((e) => e.id)).toEqual(['b', 'a']);
    });
  });

  it('spotsLeft: most first, unknown last', () => {
    const events = [
      makeEvent({ id: 'unknown', booked: null, capacity: 10 }),
      makeEvent({ id: 'two', booked: 8, capacity: 10 }),
      makeEvent({ id: 'nine', booked: 1, capacity: 10 }),
      makeEvent({ id: 'full', booked: 10, capacity: 10 }),
    ];
    expect(sortEvents(events, 'spotsLeft', NOW).map((e) => e.id)).toEqual(['nine', 'two', 'full', 'unknown']);
  });

  it('popularity: highest fill ratio first, unknown last', () => {
    const events = [
      makeEvent({ id: 'half', booked: 5, capacity: 10 }),
      makeEvent({ id: 'unknown', booked: null }),
      makeEvent({ id: 'full', booked: 6, capacity: 6 }),
      makeEvent({ id: 'empty', booked: 0, capacity: 6 }),
    ];
    expect(sortEvents(events, 'popularity', NOW).map((e) => e.id)).toEqual(['full', 'half', 'empty', 'unknown']);
  });

  it.each(['date', 'spotsLeft', 'popularity'] as const)(
    '%s: ties break on startsAt then id, independent of input order',
    (key) => {
      const events = [
        makeEvent({ id: 'evt_c', startsAt: NOW + 2 * DAY }),
        makeEvent({ id: 'evt_b', startsAt: NOW + DAY }),
        makeEvent({ id: 'evt_a', startsAt: NOW + DAY }),
      ];
      const expected = ['evt_a', 'evt_b', 'evt_c'];
      expect(sortEvents(events, key, NOW).map((e) => e.id)).toEqual(expected);
      expect(sortEvents([...events].reverse(), key, NOW).map((e) => e.id)).toEqual(expected);
    },
  );
});
