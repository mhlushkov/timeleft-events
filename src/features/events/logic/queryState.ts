import type { EventQuery, EventStatus } from '../types';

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
