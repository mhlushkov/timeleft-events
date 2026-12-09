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
