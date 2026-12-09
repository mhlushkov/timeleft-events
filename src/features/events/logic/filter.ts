import type { DiningEvent, EventQuery } from '../types';
import { hasSpotsLeft } from './availability';
import { tokenize } from './normalize';
import { matchesSearchTokens } from './search';
import { getStatus } from './status';

export type FilterQuery = Pick<EventQuery, 'search' | 'cityIds' | 'types' | 'statuses' | 'onlyAvailable'>;

/**
 * Narrows events by search, cities, types, statuses and availability. Empty arrays mean "all".
 * Order is preserved; sorting is `sortEvents`. For status counts that ignore the status
 * filter, call with `{ ...query, statuses: [] }`.
 */
export function applyQuery(events: readonly DiningEvent[], query: FilterQuery, now: number): DiningEvent[] {
  const queryTokens = tokenize(query.search);
  const cityIds = query.cityIds.length > 0 ? new Set(query.cityIds) : null;
  const types = query.types.length > 0 ? new Set(query.types) : null;
  const statuses = query.statuses.length > 0 ? new Set(query.statuses) : null;

  return events.filter(
    (e) =>
      (cityIds === null || cityIds.has(e.city.id)) &&
      (types === null || types.has(e.type)) &&
      (statuses === null || statuses.has(getStatus(e, now))) &&
      (!query.onlyAvailable || hasSpotsLeft(e)) &&
      matchesSearchTokens(e, queryTokens),
  );
}
