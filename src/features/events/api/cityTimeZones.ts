/**
 * IANA time zones for the cities the API serves, keyed by API city id.
 * The payload has no time zone, and users plan in the event's local time.
 * Unknown cities fall back to the device zone (timeZone: null).
 */
const CITY_TIME_ZONES: Readonly<Record<number, string>> = {
  1: 'Europe/Paris', // Paris
  2: 'Europe/Paris', // Lyon
  3: 'Europe/Madrid', // Málaga
  4: 'Europe/Madrid', // Madrid
  5: 'America/Sao_Paulo', // São Paulo
  6: 'America/Manaus', // Manaus
  7: 'America/New_York', // New York
  8: 'America/Los_Angeles', // Los Angeles
  9: 'Europe/Warsaw', // Kraków
  10: 'Europe/Zurich', // Zürich
  11: 'Europe/London', // London
  12: 'Asia/Bangkok', // Bangkok
  13: 'Australia/Melbourne', // Melbourne
  14: 'Europe/Lisbon', // Lisboa
};

export function getCityTimeZone(cityId: number): string | null {
  return CITY_TIME_ZONES[cityId] ?? null;
}
