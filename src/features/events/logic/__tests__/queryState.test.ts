import { DEFAULT_QUERY, type EventStatus } from '../../types';
import { countActiveFilters, formatCityLabel, formatResultLine, toggleStatusFilter } from '../queryState';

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
