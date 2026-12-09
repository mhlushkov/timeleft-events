import { LIVE_WINDOW_MS, type DiningEvent, type EventStatus } from '../types';

/**
 * Status shown to users. The date wins over the server status, except
 * `cancelled`, which is always kept. `live` covers [startsAt, startsAt + 2h).
 */
export function getStatus(event: Pick<DiningEvent, 'startsAt' | 'cancelled'>, now: number): EventStatus {
  if (event.cancelled) return 'cancelled';
  if (now < event.startsAt) return 'upcoming';
  if (now - event.startsAt < LIVE_WINDOW_MS) return 'live';
  return 'past';
}

/** True while the event has not finished (upcoming or inside the live window), regardless of cancellation. */
export function isCurrent(startsAt: number, now: number): boolean {
  return now - startsAt < LIVE_WINDOW_MS;
}
