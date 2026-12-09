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
const FIELD_OPTIONS = {
  weekday: { weekday: 'short' },
  day: { day: 'numeric' },
  month: { month: 'short' },
  // 24-hour clock comes from the locale (en-GB); no hourCycle, same options as formatEventDate.
  time: { hour: '2-digit', minute: '2-digit' },
  longWeekday: { weekday: 'long' },
  longMonth: { month: 'long' },
  // Latin digits whatever the locale, so the calendar maths below can parse them.
  year: { year: 'numeric', numberingSystem: 'latn' },
  monthNumber: { month: 'numeric', numberingSystem: 'latn' },
  dayNumber: { day: 'numeric', numberingSystem: 'latn' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

type Field = keyof typeof FIELD_OPTIONS;

const fieldFormatters = new Map<string, Intl.DateTimeFormat>();

function getFieldFormatter(field: Field, timeZone: string | undefined, locale: string | undefined): Intl.DateTimeFormat {
  const key = `${field}|${locale ?? ''}|${timeZone ?? ''}`;
  let formatter = fieldFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...FIELD_OPTIONS[field], timeZone });
    fieldFormatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Formats `fields` of `startsAt` in `timeZone`, falling back to the device zone when it is null
 * or not a valid IANA zone (all fields from the same zone).
 */
function formatFields<F extends Field>(
  fields: readonly F[],
  startsAt: number,
  timeZone: string | null,
  locale: string | undefined,
): Record<F, string> {
  const run = (zone: string | undefined) => {
    const out = {} as Record<F, string>;
    for (const field of fields) out[field] = getFieldFormatter(field, zone, locale).format(startsAt);
    return out;
  };
  if (timeZone !== null) {
    try {
      return run(timeZone);
    } catch {
      // RangeError: unknown time zone. Use the device zone below.
    }
  }
  return run(undefined);
}

const PART_FIELDS = ['weekday', 'day', 'month', 'time'] as const;

/**
 * The pieces of the event start that the card lays out separately (date stub + time),
 * in the city's time zone. Same device-zone fallback as `formatEventDate`.
 */
export function getEventDateParts(startsAt: number, timeZone: string | null, locale?: string): EventDateParts {
  return formatFields(PART_FIELDS, startsAt, timeZone, locale);
}

/** "Saturday, 12 December" in the city's time zone (detail hero). */
export function formatLongDate(startsAt: number, timeZone: string | null, locale?: string): string {
  const f = formatFields(['longWeekday', 'dayNumber', 'longMonth'], startsAt, timeZone, locale);
  return `${f.longWeekday}, ${f.dayNumber} ${f.longMonth}`;
}

/** "19:30": the start time alone, in the given zone (null = device zone). */
export function formatTime(startsAt: number, timeZone: string | null, locale?: string): string {
  return formatFields(['time'], startsAt, timeZone, locale).time;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar day of `instant` in `timeZone`, as days since the epoch. */
function calendarDay(instant: number, timeZone: string | null): number {
  const f = formatFields(['year', 'monthNumber', 'dayNumber'], instant, timeZone, 'en-GB');
  return Date.UTC(Number(f.year), Number(f.monthNumber) - 1, Number(f.dayNumber)) / DAY_MS;
}

/**
 * "Today", "Tomorrow", "In 3 days", "Yesterday", "5 days ago", by calendar day in the event's
 * time zone (an event at 00:30 tomorrow is "Tomorrow" even if it is 2 hours away).
 */
export function formatRelativeDay(startsAt: number, now: number, timeZone: string | null): string {
  const days = calendarDay(startsAt, timeZone) - calendarDay(now, timeZone);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}
