const OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string | undefined, locale: string | undefined): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${timeZone ?? ''}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...OPTIONS, timeZone });
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Event start in the city's time zone, e.g. "Thu 10 Dec, 19:30" (en-GB).
 * Falls back to the device zone when `timeZone` is null or not a valid IANA zone.
 * Formatters are cached per locale + zone (list rows call this a lot).
 */
export function formatEventDate(startsAt: number, timeZone: string | null, locale?: string): string {
  if (timeZone !== null) {
    try {
      return getFormatter(timeZone, locale).format(startsAt);
    } catch {
      // RangeError: unknown time zone. Use the device zone below.
    }
  }
  return getFormatter(undefined, locale).format(startsAt);
}

export interface EventDateParts {
  /** "Sat" */
  weekday: string;
  /** "12" */
  day: string;
  /** "Dec" */
  month: string;
  /** "19:30" (24-hour) */
  time: string;
}

// One formatter per field, read with `format()`. Not `formatToParts()`: on iOS in Expo Go it drops
// the hour/minute parts, so the card showed ":" instead of the time (Android was fine).
const PART_OPTIONS = {
  weekday: { weekday: 'short' },
  day: { day: 'numeric' },
  month: { month: 'short' },
  // 24-hour clock comes from the locale (en-GB); no hourCycle, same options as formatEventDate.
  time: { hour: '2-digit', minute: '2-digit' },
} satisfies Record<keyof EventDateParts, Intl.DateTimeFormatOptions>;

const partFormatters = new Map<string, Intl.DateTimeFormat>();

function getPartFormatter(
  part: keyof EventDateParts,
  timeZone: string | undefined,
  locale: string | undefined,
): Intl.DateTimeFormat {
  const key = `${part}|${locale ?? ''}|${timeZone ?? ''}`;
  let formatter = partFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...PART_OPTIONS[part], timeZone });
    partFormatters.set(key, formatter);
  }
  return formatter;
}

function toParts(startsAt: number, timeZone: string | undefined, locale: string | undefined): EventDateParts {
  const format = (part: keyof EventDateParts) => getPartFormatter(part, timeZone, locale).format(startsAt);
  return { weekday: format('weekday'), day: format('day'), month: format('month'), time: format('time') };
}

/**
 * The pieces of the event start that the card lays out separately (date stub + time),
 * in the city's time zone. Same device-zone fallback as `formatEventDate`.
 */
export function getEventDateParts(startsAt: number, timeZone: string | null, locale?: string): EventDateParts {
  if (timeZone !== null) {
    try {
      return toParts(startsAt, timeZone, locale);
    } catch {
      // RangeError: unknown time zone. Use the device zone below.
    }
  }
  return toParts(startsAt, undefined, locale);
}
