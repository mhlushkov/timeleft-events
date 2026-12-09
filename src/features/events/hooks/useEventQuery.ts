import { useCallback, useDeferredValue, useMemo, useState } from 'react';

import { toggleStatusFilter } from '../logic';
import { DEFAULT_QUERY, type EventQuery, type EventStatus } from '../types';

/** What the filter sheet edits as a draft and applies in one go. */
export type SheetQuery = Pick<EventQuery, 'cityIds' | 'types' | 'onlyAvailable' | 'sort'>;

/**
 * List query state. `query.search` follows the input on every keystroke; `deferredQuery` is what the
 * list filters on, so typing stays responsive while 1,000+ events re-filter at low priority.
 */
export function useEventQuery() {
  const [query, setQuery] = useState<EventQuery>(DEFAULT_QUERY);
  const deferredSearch = useDeferredValue(query.search);
  const deferredQuery = useMemo(() => ({ ...query, search: deferredSearch }), [query, deferredSearch]);

  const setSearch = useCallback((search: string) => setQuery((q) => ({ ...q, search })), []);
  const clearSearch = useCallback(() => setQuery((q) => ({ ...q, search: '' })), []);
  const showAllStatuses = useCallback(() => setQuery((q) => ({ ...q, statuses: [] })), []);
  const toggleStatus = useCallback(
    (status: EventStatus) => setQuery((q) => ({ ...q, statuses: toggleStatusFilter(q.statuses, status) })),
    [],
  );
  const applySheet = useCallback((sheet: SheetQuery) => setQuery((q) => ({ ...q, ...sheet })), []);
  /** Back to the default view, keeping the search text and sort. */
  const clearFilters = useCallback(
    () =>
      setQuery((q) => ({
        ...q,
        cityIds: DEFAULT_QUERY.cityIds,
        types: DEFAULT_QUERY.types,
        onlyAvailable: DEFAULT_QUERY.onlyAvailable,
        statuses: DEFAULT_QUERY.statuses,
      })),
    [],
  );

  return { query, deferredQuery, setSearch, clearSearch, showAllStatuses, toggleStatus, applySheet, clearFilters };
}
