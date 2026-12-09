import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import type { DiningEvent } from '../types';
import { eventsQueryOptions } from './useEvents';

/**
 * One event from the shared events cache. On a cold start (deep link) this fetches the whole list.
 * `data` is null once loaded when no event has this id.
 */
export function useEvent(id: string | undefined) {
  const select = useCallback(
    (events: DiningEvent[]): DiningEvent | null => events.find((event) => event.id === id) ?? null,
    [id]
  );
  return useQuery({ ...eventsQueryOptions, select });
}
