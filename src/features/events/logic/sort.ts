import type { DiningEvent, SortKey } from '../types';
import { getAvailability } from './availability';
import { isCurrent } from './status';

type Comparator = (a: DiningEvent, b: DiningEvent) => number;

/** Final tie-breakers so the order is total and deterministic: startsAt ascending, then id. */
const byStartThenId: Comparator = (a, b) =>
  a.startsAt - b.startsAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Descending by a nullable number; null (unknown) always last. */
function descNullsLast(x: number | null, y: number | null): number {
  if (x === null && y === null) return 0;
  if (x === null) return 1;
  if (y === null) return -1;
  return y - x;
}

function dateComparator(now: number): Comparator {
  return (a, b) => {
    const aCurrent = isCurrent(a.startsAt, now);
    const bCurrent = isCurrent(b.startsAt, now);
    if (aCurrent !== bCurrent) return aCurrent ? -1 : 1;
    // Upcoming/live: soonest first. Past: most recent first.
    const byDate = aCurrent ? a.startsAt - b.startsAt : b.startsAt - a.startsAt;
    return byDate || byStartThenId(a, b);
  };
}

const spotsLeftComparator: Comparator = (a, b) =>
  descNullsLast(getAvailability(a).spotsLeft, getAvailability(b).spotsLeft) || byStartThenId(a, b);

const popularityComparator: Comparator = (a, b) =>
  descNullsLast(getAvailability(a).fillRatio, getAvailability(b).fillRatio) || byStartThenId(a, b);

/**
 * Returns a new sorted array (input untouched).
 * - `date`: upcoming and live soonest first, then past most recent first.
 * - `spotsLeft`: most spots first. `popularity`: highest fill ratio first. Unknown availability last.
 * Ties break on startsAt, then id.
 */
export function sortEvents(events: readonly DiningEvent[], sort: SortKey, now: number): DiningEvent[] {
  const comparator =
    sort === 'date' ? dateComparator(now) : sort === 'spotsLeft' ? spotsLeftComparator : popularityComparator;
  return [...events].sort(comparator);
}
