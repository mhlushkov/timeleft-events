import type { DiningEvent } from '../types';

export type AvailabilityLabel = 'available' | 'almostFull' | 'full' | 'unknown';

export interface Availability {
  /** null when bookings are unknown. */
  spotsLeft: number | null;
  /** booked / capacity in [0, 1]; null when bookings are unknown. A zero-capacity event is full (1). */
  fillRatio: number | null;
  label: AvailabilityLabel;
}

export const ALMOST_FULL_RATIO = 0.8;
export const ALMOST_FULL_SPOTS = 3;

export function getAvailability(event: Pick<DiningEvent, 'booked' | 'capacity'>): Availability {
  const { booked } = event;
  if (booked === null) return { spotsLeft: null, fillRatio: null, label: 'unknown' };

  const capacity = Math.max(0, event.capacity);
  const taken = Math.min(Math.max(0, booked), capacity);
  const spotsLeft = capacity - taken;
  const fillRatio = capacity === 0 ? 1 : taken / capacity;

  let label: AvailabilityLabel = 'available';
  if (spotsLeft === 0) label = 'full';
  else if (fillRatio >= ALMOST_FULL_RATIO || spotsLeft <= ALMOST_FULL_SPOTS) label = 'almostFull';

  return { spotsLeft, fillRatio, label };
}

/** Has at least one known free spot. Unknown availability is not available. */
export function hasSpotsLeft(event: Pick<DiningEvent, 'booked' | 'capacity'>): boolean {
  const { spotsLeft } = getAvailability(event);
  return spotsLeft !== null && spotsLeft > 0;
}
