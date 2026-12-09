import type { DiningEvent } from '../../types';

/** 2026-12-09T12:00:00Z. Tests pass this as `now`. */
export const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);
export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export function makeEvent(overrides: Partial<DiningEvent> = {}): DiningEvent {
  return {
    id: 'evt_1',
    type: 'dinner',
    startsAt: NOW + DAY,
    zone: { id: 1, name: 'Le Marais' },
    city: { id: 1, name: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
    booked: 2,
    capacity: 6,
    cancelled: false,
    ...overrides,
  };
}
