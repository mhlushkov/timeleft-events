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

const PARTS_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
};

const partFormatters = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string | undefined, locale: string | undefined): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${timeZone ?? ''}`;
  let formatter = partFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...PARTS_OPTIONS, timeZone });
    partFormatters.set(key, formatter);
  }
  return formatter;
}

function toParts(formatter: Intl.DateTimeFormat, startsAt: number): EventDateParts {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of formatter.formatToParts(startsAt)) parts[part.type] = part.value;
  return {
    weekday: parts.weekday ?? '',
    day: parts.day ?? '',
    month: parts.month ?? '',
    time: `${parts.hour ?? ''}:${parts.minute ?? ''}`,
  };
}

/**
 * The pieces of the event start that the card lays out separately (date stub + time),
 * in the city's time zone. Same device-zone fallback as `formatEventDate`.
 */
export function getEventDateParts(startsAt: number, timeZone: string | null, locale?: string): EventDateParts {
  if (timeZone !== null) {
    try {
      return toParts(getPartsFormatter(timeZone, locale), startsAt);
    } catch {
      // RangeError: unknown time zone. Use the device zone below.
    }
  }
  return toParts(getPartsFormatter(undefined, locale), startsAt);
}
