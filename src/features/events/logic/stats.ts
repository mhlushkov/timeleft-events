import type { DiningEvent, StatusCounts } from '../types';
import { getStatus } from './status';

export function countByStatus(events: readonly DiningEvent[], now: number): StatusCounts {
  const counts: StatusCounts = { upcoming: 0, live: 0, past: 0, cancelled: 0, total: events.length };
  for (const e of events) counts[getStatus(e, now)] += 1;
  return counts;
}
