import type { DiningEvent } from '../types';
import { getAvailability } from './availability';
import { sortEvents } from './sort';
import { getStatus } from './status';

export interface SimilarCriteria {
  type: string;
  cityId: number;
  /** The event the user came from (usually the full one). */
  excludeId?: string;
}

/**
 * Alternatives to a full event: same type and city, still upcoming, not known to be full.
 * Unknown availability stays in (it may well have spots; the card says it is unknown).
 * Live events are left out: they have already started. Soonest first.
 */
export function findSimilarEvents(
  events: readonly DiningEvent[],
  { type, cityId, excludeId }: SimilarCriteria,
  now: number,
): DiningEvent[] {
  const similar = events.filter(
    (e) =>
      e.id !== excludeId &&
      e.type === type &&
      e.city.id === cityId &&
      getStatus(e, now) === 'upcoming' &&
      getAvailability(e).label !== 'full',
  );
  return sortEvents(similar, 'date', now);
}
