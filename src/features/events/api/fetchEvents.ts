import { Platform } from 'react-native';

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

/**
 * The CDN sends `max-age=3600`, so the phone's HTTP cache (OkHttp, NSURLCache) would answer from
 * disk for an hour without asking. `max-age=0` makes it revalidate with `If-None-Match` every time:
 * a 304 with no body when nothing changed. (`no-cache` skips the cache entirely on Android: a full
 * 200 every time. Measured on the emulator.)
 * Native only: on web, `Cache-Control` is not a CORS-safelisted request header, so it would add a
 * preflight, and the whole list would fail if the CDN does not allow the header. Browsers revalidate anyway.
 */
const REVALIDATE = { 'Cache-Control': 'max-age=0' } as const;

export async function fetchEvents(signal?: AbortSignal): Promise<DiningEvent[]> {
  const headers = Platform.OS === 'web' ? undefined : REVALIDATE;
  const response = await fetch(EVENTS_URL, { signal, headers });
  if (!response.ok) throw new EventsRequestError(response.status);
  return parsePayload(await readJson(response));
}

/**
 * Only a body that is not JSON is a payload error. Anything else while reading
 * (connection drop, abort) is a transport failure and must stay retryable.
 */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new EventsPayloadError(error);
    throw error;
  }
}

function parsePayload(body: unknown): DiningEvent[] {
  try {
    return parseEvents(body).events;
  } catch (error) {
    throw new EventsPayloadError(error);
  }
}
