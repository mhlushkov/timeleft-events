/**
 * Domain types for event discovery.
 *
 * This file is the contract between the data layer (parseEvents), the pure
 * logic (search / filter / sort / stats) and the UI. The raw API shape never
 * leaves the data layer.
 */

/**
 * Status shown to users. Derived on-device from `startsAt` and `now`:
 * the date wins over the server status, except `cancelled`, which is kept.
 */
export type EventStatus = 'upcoming' | 'live' | 'past' | 'cancelled';

export const EVENT_STATUSES: readonly EventStatus[] = ['upcoming', 'live', 'past', 'cancelled'];

/** An event counts as `live` from its start until this long after it. Assumed: the API has no duration. */
export const LIVE_WINDOW_MS = 2 * 60 * 60 * 1000;

export interface EventCity {
  id: number;
  name: string;
  country: string;
  /** IANA zone used to show local event time; null when the city is unknown to us. */
  timeZone: string | null;
}

export interface EventZone {
  id: number;
  name: string;
}

/** A validated, normalised event, produced by parseEvents. */
export interface DiningEvent {
  id: string;
  /** Trimmed and lowercased (e.g. "dinner"); "other" when missing or blank. */
  type: string;
  /** Start time as epoch milliseconds (UTC). */
  startsAt: number;
  zone: EventZone;
  city: EventCity;
  /** null when the API did not report bookings: availability unknown. */
  booked: number | null;
  capacity: number;
  /** The server marked the event cancelled. */
  cancelled: boolean;
}

export type SortKey = 'date' | 'spotsLeft' | 'popularity';

/** Everything the user can do to narrow and order the list. Empty arrays mean "all". */
export interface EventQuery {
  search: string;
  cityIds: number[];
  types: string[];
  statuses: EventStatus[];
  onlyAvailable: boolean;
  sort: SortKey;
}

export const DEFAULT_QUERY: EventQuery = {
  search: '',
  cityIds: [],
  types: [],
  statuses: ['upcoming', 'live'],
  onlyAvailable: false,
  sort: 'date',
};

export type StatusCounts = Record<EventStatus, number> & { total: number };
