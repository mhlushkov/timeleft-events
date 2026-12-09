import type { DiningEvent } from '../types';
import { getAvailability } from './availability';
import { getEventDateParts } from './format';
import { getStatus } from './status';

/**
 * Router path of the event detail, e.g. `event/evt_1`. The app turns it into a full link with
 * `createAppURL` (`exp://…/--/event/evt_1` in Expo Go, `timeleftevents://event/evt_1` in a build).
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
 * - `invite`: spots left (or availability unknown): a neutral line, the event and its time.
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
 * Share text ending with `url` (the event's deep link), e.g.
 * "Drinks in Paris, Wed 9 Dec 20:30 (Paris time)". `typeLabel` is the label the screen shows ("Drinks",
 * "Dinner"), so the message names the event the way the app does. The time is the event's local time,
 * labelled with the city so a friend in another zone is not misled.
 * `mode` comes from `getShareMode`, so the button style and the message never disagree.
 */
export function buildEventShare(
  event: DiningEvent,
  mode: ShareMode,
  { url, typeLabel, locale }: { url: string; typeLabel: string; locale?: string },
): EventShareContent {
  const title = `${typeLabel} in ${event.city.name}`;
  const d = getEventDateParts(event.startsAt, event.city.timeZone, locale);
  const when = `${d.weekday} ${d.day} ${d.month} ${d.time}${event.city.timeZone ? ` (${event.city.name} time)` : ''}`;
  const line =
    mode === 'full' ? `${title} on ${when} is full, but more Timeleft events are coming up.` : `${title}, ${when}`;
  return { title, message: [line, url].join('\n') };
}
