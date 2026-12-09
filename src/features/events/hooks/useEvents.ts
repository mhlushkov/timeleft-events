import { useQuery } from '@tanstack/react-query';

import { fetchEvents } from '../api/fetchEvents';

export const eventsQueryKey = ['events'] as const;

export function useEvents() {
  return useQuery({
    queryKey: eventsQueryKey,
    queryFn: ({ signal }) => fetchEvents(signal),
  });
}
