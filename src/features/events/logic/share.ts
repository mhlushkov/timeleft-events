import type { DiningEvent } from '../types';
import { getAvailability } from './availability';
import { getEventDateParts } from './format';
import { getStatus } from './status';

/**
 * Router path of the event detail, e.g. `event/evt_1`. The app turns it into a full link with
 * `Linking.createURL` (`exp://…/--/event/evt_1` in Expo Go, `timeleftevents://event/evt_1` in a build).
 */
export function getEventPath(id: string): string {
  return `event/${encodeURIComponent(id)}`;
}

export interface EventShareContent {
  title: string;
  message: string;
}

/**
 * How the detail offers sharing. We do not know whether the user booked, so the text never says
 * "join me".
 * - `invite`: spots left (or availability unknown): a neutral "check out this event".
 * - `full`: still shareable, as a secondary action, and the text says it is full.
 * - `null`: past or cancelled, nothing to share.
 */
export type ShareMode = 'invite' | 'full';

export function getShareMode(event: DiningEvent, now: number): ShareMode | null {
  const status = getStatus(event, now);
  if (status === 'past' || status === 'cancelled') return null;
  return getAvailability(event).label === 'full' ? 'full' : 'invite';
}

/**
 * Share text ending with `url` (the event's deep link). The time is the event's local time, labelled
 * with the city so a friend in another zone is not misled, e.g. "Thu 11 Feb 21:00 (Madrid time)".
 * `mode` comes from `getShareMode`, so the button style and the message never disagree.
 */
export function buildEventShare(event: DiningEvent, mode: ShareMode, url: string, locale?: string): EventShareContent {
  const type = event.type.charAt(0).toUpperCase() + event.type.slice(1);
  const title = `${type} in ${event.city.name}`;
  const d = getEventDateParts(event.startsAt, event.city.timeZone, locale);
  const when = `${d.weekday} ${d.day} ${d.month} ${d.time}${event.city.timeZone ? ` (${event.city.name} time)` : ''}`;
  const what = `${event.type} in ${event.city.name}`;
  const line =
    mode === 'full'
      ? `This ${what} on ${when} is full, but more Timeleft events are coming up.`
      : `Check out this ${what}, ${when}`;
  return { title, message: [line, url].join('\n') };
}
