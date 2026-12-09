import { makeEvent } from '../__fixtures__/makeEvent';
import { DEFAULT_QUERY, type DiningEvent, type EventStatus } from '../../types';
import {
  cityOptions,
  countActiveFilters,
  formatCityLabel,
  formatResultLine,
  sameStatuses,
  toggleStatusFilter,
  typeOptions,
} from '../queryState';

describe('toggleStatusFilter', () => {
  it.each<[string, EventStatus[], EventStatus, EventStatus[]]>([
    ['from All, selects only the tapped status', [], 'past', ['past']],
    ['adds a status', ['upcoming'], 'live', ['upcoming', 'live']],
    ['removes a selected status', ['upcoming', 'live'], 'live', ['upcoming']],
    ['deselecting the last one falls back to All', ['past'], 'past', []],
  ])('%s', (_, statuses, status, expected) => {
    expect(toggleStatusFilter(statuses, status)).toEqual(expected);
  });

  it('does not mutate the input', () => {
    const statuses: EventStatus[] = ['upcoming'];
    toggleStatusFilter(statuses, 'live');
    expect(statuses).toEqual(['upcoming']);
  });
});

describe('countActiveFilters', () => {
  it('is 0 for the default query (status chips and sort are not filter groups)', () => {
    expect(countActiveFilters(DEFAULT_QUERY)).toBe(0);
  });

  it('counts groups, not values', () => {
    expect(countActiveFilters({ types: ['run', 'dinner'], onlyAvailable: true })).toBe(2);
    expect(countActiveFilters({ types: ['run', 'dinner'], onlyAvailable: false })).toBe(1);
  });

  it('does not count cities (they have their own button)', () => {
    const query = { ...DEFAULT_QUERY, cityIds: [1, 2] };
    expect(countActiveFilters(query)).toBe(0);
  });
});

describe('formatCityLabel', () => {
  it.each<[string[], string]>([
    [[], 'All cities'],
    [['Zürich'], 'Zürich'],
    [['Paris', 'Lisbon'], 'Paris, Lisbon'],
    [['Paris', 'Lisbon', 'Kraków'], 'Paris + 2 more'],
  ])('%j → %s', (names, expected) => {
    expect(formatCityLabel(names)).toBe(expected);
  });
});

describe('formatResultLine', () => {
  it.each<[number, string[], string]>([
    [1, [], '1 event'],
    [214, [], '214 events'],
    [0, ['Paris'], '0 events in Paris'],
    [48, ['Zürich'], '48 events in Zürich'],
    [38, ['Paris', 'Lyon'], '38 events in 2 cities'],
  ])('%i events in %j', (count, cities, expected) => {
    expect(formatResultLine(count, cities)).toBe(expected);
  });
});

describe('sameStatuses', () => {
  it.each<[string, EventStatus[], EventStatus[], boolean]>([
    ['both All', [], [], true],
    ['same order', ['upcoming', 'live'], ['upcoming', 'live'], true],
    ['any order', ['live', 'upcoming'], ['upcoming', 'live'], true],
    ['subset', ['upcoming'], ['upcoming', 'live'], false],
    ['superset', ['upcoming', 'live', 'past'], ['upcoming', 'live'], false],
    ['same length, different statuses', ['upcoming', 'past'], ['upcoming', 'live'], false],
  ])('%s', (_, a, b, expected) => {
    expect(sameStatuses(a, b)).toBe(expected);
  });
});

const city = (id: number, name: string, country = 'X') => ({ id, name, country, timeZone: null });

describe('cityOptions', () => {
  const paris = makeEvent({ id: 'p1', city: city(1, 'Paris', 'France') });
  const paris2 = makeEvent({ id: 'p2', city: city(1, 'Paris', 'France') });
  const zurich = makeEvent({ id: 'z1', city: city(2, 'Zürich', 'Switzerland') });
  const krakow = makeEvent({ id: 'k1', city: city(3, 'Kraków', 'Poland') });
  const saoPaulo = makeEvent({ id: 's1', city: city(4, 'São Paulo', 'Brazil') });
  const all = [zurich, paris, saoPaulo, krakow, paris2];

  it('lists every city once, alphabetical with accents in place, counting only matching events', () => {
    expect(cityOptions([paris, paris2, krakow], all)).toEqual([
      { id: 3, name: 'Kraków', country: 'Poland', count: 1 },
      { id: 1, name: 'Paris', country: 'France', count: 2 },
      { id: 4, name: 'São Paulo', country: 'Brazil', count: 0 },
      { id: 2, name: 'Zürich', country: 'Switzerland', count: 0 },
    ]);
  });

  it('keeps cities with no matches, so none disappears while filtering', () => {
    expect(cityOptions([], all).map((c) => [c.name, c.count])).toEqual([
      ['Kraków', 0],
      ['Paris', 0],
      ['São Paulo', 0],
      ['Zürich', 0],
    ]);
  });

  it('ignores a matching event whose city is not in the full list', () => {
    expect(cityOptions([zurich], [paris])).toEqual([{ id: 1, name: 'Paris', country: 'France', count: 0 }]);
  });

  it('is empty without events', () => {
    expect(cityOptions([], [])).toEqual([]);
  });
});

describe('typeOptions', () => {
  const ORDER = ['dinner', 'drink', 'run', 'brunch'];
  const ofTypes = (...types: string[]): DiningEvent[] => types.map((type, i) => makeEvent({ id: `e${i}`, type }));

  it.each<[string, string[], string[]]>([
    ['known types in the given order', ['brunch', 'dinner', 'run', 'drink'], ['dinner', 'drink', 'run', 'brunch']],
    ['each type once', ['run', 'run', 'dinner', 'run'], ['dinner', 'run']],
    ['unknown types after known ones, alphabetical', ['yoga', 'run', 'coffee', 'dinner'], ['dinner', 'run', 'coffee', 'yoga']],
    ['only unknown types', ['yoga', 'coffee', 'other'], ['coffee', 'other', 'yoga']],
    ['no events', [], []],
  ])('%s', (_, types, expected) => {
    expect(typeOptions(ofTypes(...types), ORDER)).toEqual(expected);
  });
});
