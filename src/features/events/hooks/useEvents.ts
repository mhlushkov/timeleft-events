import { useQuery } from '@tanstack/react-query';

import { fetchEvents } from '../api/fetchEvents';

export const eventsQueryKey = ['events'] as const;

export function useEvents() {
  return useQuery({
    queryKey: eventsQueryKey,
    queryFn: ({ signal }) => fetchEvents(signal),
    // Back online: reload even if the cached list is still within staleTime.
    refetchOnReconnect: 'always',
  });
}
