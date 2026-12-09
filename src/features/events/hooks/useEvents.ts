import { queryOptions, useQuery } from '@tanstack/react-query';

import { fetchEvents } from '../api/fetchEvents';

export const eventsQueryKey = ['events'] as const;

/** Shared by the list and the detail: there is no single-event endpoint, so both read this one cache entry. */
export const eventsQueryOptions = queryOptions({
  queryKey: eventsQueryKey,
  queryFn: ({ signal }) => fetchEvents(signal),
  // Back online: reload even if the cached list is still within staleTime.
  refetchOnReconnect: 'always',
});

export function useEvents() {
  return useQuery(eventsQueryOptions);
}
