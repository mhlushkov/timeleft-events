import type { DiningEvent } from '../types';
import { formatEventDate } from './format';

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
 * Readable share text ending with `url` (the event's deep link). The time is the event's local time,
 * labelled with the city so a friend in another zone is not misled.
 */
export function buildEventShare(event: DiningEvent, url: string, locale?: string): EventShareContent {
  const type = event.type.charAt(0).toUpperCase() + event.type.slice(1);
  const title = `${type} in ${event.city.name}`;
  const when = `${formatEventDate(event.startsAt, event.city.timeZone, locale)}${
    event.city.timeZone ? ` (${event.city.name} time)` : ''
  }`;
  const lines = [
    `Join me at this Timeleft ${event.type}!`,
    `${title}, ${event.zone.name}`,
    when,
    ...(event.cancelled ? ['Note: this event was cancelled.'] : []),
    url,
  ];
  return { title, message: lines.join('\n') };
}
