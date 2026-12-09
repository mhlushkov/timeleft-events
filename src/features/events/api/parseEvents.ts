import type { DiningEvent } from '../types';
import { getCityTimeZone } from './cityTimeZones';
import { type RawEvent, rawEventListSchema, rawEventSchema } from './schema';

export interface ParseResult {
  events: DiningEvent[];
  /** Records dropped as invalid or duplicate. Useful for logging and data-quality alerts. */
  dropped: number;
}

/**
 * Turns the raw API payload into domain events.
 * Never throws on a bad record: it is dropped. Throws only if the payload is not a list.
 * Duplicate ids: the first *valid* record wins; an invalid record does not claim its id.
 */
export function parseEvents(payload: unknown): ParseResult {
  const items = rawEventListSchema.parse(payload);
  const valid: RawEvent[] = [];
  const zoneNames = new Map<number, string>();

  for (const item of items) {
    const result = rawEventSchema.safeParse(item);
    if (!result.success) continue;
    valid.push(result.data);
    const { zone } = result.data;
    if (zone.name && !zoneNames.has(zone.id)) zoneNames.set(zone.id, zone.name);
  }

  const seen = new Set<string>();
  const events: DiningEvent[] = [];
  for (const raw of valid) {
    const zoneName = raw.zone.name || zoneNames.get(raw.zone.id);
    if (!zoneName || seen.has(raw.id)) continue;
    seen.add(raw.id);
    events.push(toDiningEvent(raw, zoneName));
  }

  return { events, dropped: items.length - events.length };
}

function toDiningEvent(raw: RawEvent, zoneName: string): DiningEvent {
  const { zone } = raw;
  return {
    id: raw.id,
    type: normalizeType(raw.type),
    startsAt: Date.parse(raw.date),
    zone: { id: zone.id, name: zoneName },
    city: {
      id: zone.city.id,
      name: zone.city.name,
      country: zone.city.country.name,
      timeZone: getCityTimeZone(zone.city.id),
    },
    booked: raw.booked == null ? null : Math.min(raw.booked, raw.capacity),
    capacity: raw.capacity,
    cancelled: raw.status?.trim().toLowerCase() === 'cancelled',
  };
}

function normalizeType(type: string | null | undefined): string {
  const normalized = type?.trim().toLowerCase();
  return normalized ? normalized : 'other';
}
