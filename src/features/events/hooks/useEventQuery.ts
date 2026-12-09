import { useCallback, useDeferredValue, useMemo, useState } from 'react';

import { toggleStatusFilter } from '../logic';
import { DEFAULT_QUERY, type EventQuery, type EventStatus, type SortKey } from '../types';

/** What the filter sheet edits as a draft and applies in one go. */
export type SheetQuery = Pick<EventQuery, 'types' | 'onlyAvailable'>;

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
  const setSort = useCallback((sort: SortKey) => setQuery((q) => ({ ...q, sort })), []);
  const setCities = useCallback((cityIds: number[]) => setQuery((q) => ({ ...q, cityIds })), []);
  /** Back to the default view, keeping the search text, sort and city choice. */
  const clearFilters = useCallback(
    () =>
      setQuery((q) => ({
        ...q,
        types: DEFAULT_QUERY.types,
        onlyAvailable: DEFAULT_QUERY.onlyAvailable,
        statuses: DEFAULT_QUERY.statuses,
      })),
    [],
  );

  return {
    query,
    deferredQuery,
    setSearch,
    clearSearch,
    showAllStatuses,
    toggleStatus,
    applySheet,
    setSort,
    setCities,
    clearFilters,
  };
}
