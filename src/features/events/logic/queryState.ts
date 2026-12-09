import type { DiningEvent, EventQuery, EventStatus } from '../types';

/**
 * Status chip toggle (docs/design.md §2.4). `[]` means "All".
 * Selecting a status from "All" selects only it; deselecting the last one falls back to "All".
 */
export function toggleStatusFilter(statuses: readonly EventStatus[], status: EventStatus): EventStatus[] {
  if (statuses.includes(status)) return statuses.filter((s) => s !== status);
  return [...statuses, status];
}

/**
 * Filter groups behind the "Filters" button: type and only-with-spots. City is not counted: it has
 * its own button at the top of the list (docs/design.md §2.5).
 */
export function countActiveFilters(query: Pick<EventQuery, 'types' | 'onlyAvailable'>): number {
  return (query.types.length > 0 ? 1 : 0) + (query.onlyAvailable ? 1 : 0);
}

/** City button label: "All cities", "Paris", "Paris, Lisbon", "Paris + 2 more". */
export function formatCityLabel(cityNames: readonly string[]): string {
  const [first, second] = cityNames;
  if (first === undefined) return 'All cities';
  if (second === undefined) return first;
  if (cityNames.length === 2) return `${first}, ${second}`;
  return `${first} + ${cityNames.length - 1} more`;
}

/** "1 event", "214 events", "48 events in Paris", "38 events in 2 cities". */
export function formatResultLine(count: number, cityNames: readonly string[]): string {
  const events = count === 1 ? '1 event' : `${count} events`;
  if (cityNames.length === 0) return events;
  if (cityNames.length === 1) return `${events} in ${cityNames[0]}`;
  return `${events} in ${cityNames.length} cities`;
}

/** Same statuses, in any order (the chips can be picked in any order). */
export function sameStatuses(a: readonly EventStatus[], b: readonly EventStatus[]): boolean {
  return a.length === b.length && a.every((s) => b.includes(s));
}

export interface CityOption {
  id: number;
  name: string;
  country: string;
  /** Events in this city with the current search and filters (city aside). */
  count: number;
}

/**
 * Every city in `all` (so none disappears while filtering), alphabetical with accents respected
 * (Kraków, São Paulo, Zürich), each with its count in `matching`.
 */
export function cityOptions(matching: readonly DiningEvent[], all: readonly DiningEvent[]): CityOption[] {
  const byId = new Map<number, CityOption>();
  for (const e of all) {
    if (!byId.has(e.city.id)) byId.set(e.city.id, { id: e.city.id, name: e.city.name, country: e.city.country, count: 0 });
  }
  for (const e of matching) {
    const city = byId.get(e.city.id);
    if (city) city.count += 1;
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Types present in the data: those in `knownOrder` first, in that order, then the rest alphabetically. */
export function typeOptions(events: readonly DiningEvent[], knownOrder: readonly string[]): string[] {
  const rank = (t: string) => {
    const i = knownOrder.indexOf(t);
    return i === -1 ? knownOrder.length : i;
  };
  return [...new Set(events.map((e) => e.type))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
