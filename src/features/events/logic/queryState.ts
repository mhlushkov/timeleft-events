import type { EventQuery, EventStatus } from '../types';

/**
 * Status chip toggle (docs/design.md §2.4). `[]` means "All".
 * Selecting a status from "All" selects only it; deselecting the last one falls back to "All".
 */
export function toggleStatusFilter(statuses: readonly EventStatus[], status: EventStatus): EventStatus[] {
  if (statuses.includes(status)) return statuses.filter((s) => s !== status);
  return [...statuses, status];
}

/** Filter groups set in the filter sheet: city, type, only-with-spots. Drives the "Filters" badge. */
export function countActiveFilters(query: Pick<EventQuery, 'cityIds' | 'types' | 'onlyAvailable'>): number {
  return (query.cityIds.length > 0 ? 1 : 0) + (query.types.length > 0 ? 1 : 0) + (query.onlyAvailable ? 1 : 0);
}

/** "1 event", "214 events", "48 events in Paris", "38 events in 2 cities". */
export function formatResultLine(count: number, cityNames: readonly string[]): string {
  const events = count === 1 ? '1 event' : `${count} events`;
  if (cityNames.length === 0) return events;
  if (cityNames.length === 1) return `${events} in ${cityNames[0]}`;
  return `${events} in ${cityNames.length} cities`;
}
