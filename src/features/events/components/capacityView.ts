import type { ThemeColors } from '@/constants/Colors';

import { getAvailability } from '../logic';
import type { DiningEvent, EventStatus } from '../types';

export interface CapacityView {
  showBar: boolean;
  /** 0..1 */
  ratio: number;
  label: string;
  color: string;
  weight: '500' | '700';
  fill: string;
}

/**
 * Bar + label for an event's capacity (docs/design.md §3.2). The maths (spots left,
 * almost-full threshold) is `getAvailability`; this only maps it to copy and colour.
 */
export function capacityView(
  c: ThemeColors,
  status: EventStatus,
  event: Pick<DiningEvent, 'booked' | 'capacity'>,
): CapacityView {
  const { spotsLeft, fillRatio, label } = getAvailability(event);
  const muted = { color: c.textMuted, weight: '500' as const, fill: c.barNeutral };

  if (status === 'cancelled') return { ...muted, showBar: false, ratio: 0, label: 'Not taking guests' };
  if (status === 'past') {
    return fillRatio === null
      ? { ...muted, showBar: false, ratio: 0, label: 'Finished' }
      : { ...muted, showBar: true, ratio: fillRatio, label: `${event.booked} of ${event.capacity} joined` };
  }
  if (spotsLeft === null || fillRatio === null) {
    return { ...muted, showBar: false, ratio: 0, label: `Availability unknown · ${event.capacity} seats` };
  }
  if (label === 'full') return { showBar: true, ratio: 1, label: 'Full', color: c.text, weight: '700', fill: c.full };
  if (label === 'almostFull') {
    return {
      showBar: true,
      ratio: fillRatio,
      label: spotsLeft <= 3 ? spotsLabel(spotsLeft) : 'Almost full',
      color: c.almostFull,
      weight: '700',
      fill: c.almostFullBar,
    };
  }
  return { ...muted, showBar: true, ratio: fillRatio, label: spotsLabel(spotsLeft) };
}

function spotsLabel(spotsLeft: number): string {
  return spotsLeft === 1 ? '1 spot left' : `${spotsLeft} spots left`;
}
