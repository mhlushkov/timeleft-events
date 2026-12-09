import { DEFAULT_QUERY, type EventQuery } from '../../types';
import { DAY, HOUR, NOW, makeEvent } from '../__fixtures__/makeEvent';
import { applyQuery } from '../filter';

const paris = { id: 1, name: 'Paris', country: 'France', timeZone: 'Europe/Paris' };
const malaga = { id: 2, name: 'Málaga', country: 'Spain', timeZone: 'Europe/Madrid' };

const events = [
  makeEvent({ id: 'upcoming-paris-dinner', city: paris, type: 'dinner', startsAt: NOW + DAY }),
  makeEvent({ id: 'live-malaga-drink', city: malaga, type: 'drink', startsAt: NOW - HOUR }),
  makeEvent({ id: 'past-paris-run', city: paris, type: 'run', startsAt: NOW - DAY }),
  makeEvent({ id: 'cancelled-malaga-dinner', city: malaga, type: 'dinner', cancelled: true }),
  makeEvent({ id: 'full-paris-dinner', city: paris, type: 'dinner', booked: 6, capacity: 6 }),
  makeEvent({ id: 'unknown-malaga-dinner', city: malaga, type: 'dinner', booked: null }),
];

const all: EventQuery = { ...DEFAULT_QUERY, statuses: [] };
const ids = (q: Partial<EventQuery>) => applyQuery(events, { ...all, ...q }, NOW).map((e) => e.id);

describe('applyQuery', () => {
  it('empty query keeps everything in input order', () => {
    expect(ids({})).toEqual(events.map((e) => e.id));
  });

  it('default query keeps upcoming + live', () => {
    expect(applyQuery(events, DEFAULT_QUERY, NOW).map((e) => e.id)).toEqual([
      'upcoming-paris-dinner',
      'live-malaga-drink',
      'full-paris-dinner',
      'unknown-malaga-dinner',
    ]);
  });

  it.each<[string, Partial<EventQuery>, string[]]>([
    ['cities', { cityIds: [2] }, ['live-malaga-drink', 'cancelled-malaga-dinner', 'unknown-malaga-dinner']],
    ['types', { types: ['drink', 'run'] }, ['live-malaga-drink', 'past-paris-run']],
    ['statuses', { statuses: ['past', 'cancelled'] }, ['past-paris-run', 'cancelled-malaga-dinner']],
    [
      'onlyAvailable excludes full and unknown',
      { onlyAvailable: true },
      ['upcoming-paris-dinner', 'live-malaga-drink', 'past-paris-run', 'cancelled-malaga-dinner'],
    ],
    ['search (accent-insensitive)', { search: 'malaga drink' }, ['live-malaga-drink']],
    [
      'combined',
      { search: 'dinr', cityIds: [1], statuses: ['upcoming'], onlyAvailable: true },
      ['upcoming-paris-dinner'],
    ],
    ['no match', { search: 'tokyo' }, []],
  ])('%s', (_label, q, expected) => {
    expect(ids(q)).toEqual(expected);
  });

  it('does not mutate the input', () => {
    const copy = [...events];
    applyQuery(events, { ...all, cityIds: [1] }, NOW);
    expect(events).toEqual(copy);
  });
});
