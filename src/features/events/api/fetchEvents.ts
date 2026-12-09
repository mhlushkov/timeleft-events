import type { DiningEvent } from '../types';
import { parseEvents } from './parseEvents';

export const EVENTS_URL = 'https://cdn.timeleft.com/frontend-tech-test/mobile-events.json';

export class EventsRequestError extends Error {
  constructor(readonly status: number) {
    super(`Events request failed with HTTP ${status}`);
    this.name = 'EventsRequestError';
  }
}

export async function fetchEvents(signal?: AbortSignal): Promise<DiningEvent[]> {
  const response = await fetch(EVENTS_URL, { signal });
  if (!response.ok) throw new EventsRequestError(response.status);
  return parseEvents(await response.json()).events;
}
