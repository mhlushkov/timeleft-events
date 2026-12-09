import type { DiningEvent } from '../types';
import { parseEvents } from './parseEvents';

export const EVENTS_URL = 'https://cdn.timeleft.com/frontend-tech-test/mobile-events.json';

/** Non-2xx response. Transient, so worth retrying. */
export class EventsRequestError extends Error {
  constructor(readonly status: number) {
    super(`Events request failed with HTTP ${status}`);
    this.name = 'EventsRequestError';
  }
}

/** 2xx response with a body we cannot read (HTML page, not JSON, not a list). Retrying will not help. */
export class EventsPayloadError extends Error {
  readonly retryable = false;

  constructor(cause: unknown) {
    super('Events response was not a valid event list', { cause });
    this.name = 'EventsPayloadError';
  }
}

export async function fetchEvents(signal?: AbortSignal): Promise<DiningEvent[]> {
  const response = await fetch(EVENTS_URL, { signal });
  if (!response.ok) throw new EventsRequestError(response.status);
  try {
    return parseEvents(await response.json()).events;
  } catch (error) {
    throw new EventsPayloadError(error);
  }
}
