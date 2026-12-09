import type { DiningEvent } from '../types';
import { tokenize } from './normalize';

type SearchableEvent = Pick<DiningEvent, 'type' | 'zone' | 'city'>;

/** Typos allowed for a query token of this length: 0 below 4 chars, 1 from 4, 2 from 8. */
export function maxTyposFor(tokenLength: number): number {
  if (tokenLength >= 8) return 2;
  if (tokenLength >= 4) return 1;
  return 0;
}

/**
 * Smallest edit distance between `query` and any prefix of `target`
 * (optimal string alignment: insert, delete, substitute, swap adjacent).
 * Stops early and returns `max + 1` once every path exceeds `max`.
 * "dinr" vs "dinner" → 1 (prefix "dinn").
 */
export function prefixEditDistance(query: string, target: string, max: number): number {
  const n = query.length;
  const m = target.length;
  if (n === 0) return 0;

  // rows[i][j] = distance between query[0..i) and target[0..j)
  let prevPrev: number[] = [];
  let prev: number[] = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const row: number[] = new Array<number>(m + 1);
    row[0] = i;
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = query[i - 1] === target[j - 1] ? 0 : 1;
      let d = Math.min((prev[j] ?? Infinity) + 1, (row[j - 1] ?? Infinity) + 1, (prev[j - 1] ?? Infinity) + cost);
      if (i > 1 && j > 1 && query[i - 1] === target[j - 2] && query[i - 2] === target[j - 1]) {
        d = Math.min(d, (prevPrev[j - 2] ?? Infinity) + 1);
      }
      row[j] = d;
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = row;
  }
  // The query is fully consumed; the target may continue (prefix match).
  return Math.min(...prev);
}

/** True when the query token matches the event token by prefix, or by prefix within the typo budget. */
export function tokenMatches(queryToken: string, eventToken: string): boolean {
  if (eventToken.startsWith(queryToken)) return true;
  const max = maxTyposFor(queryToken.length);
  if (max === 0) return false;
  return prefixEditDistance(queryToken, eventToken, max) <= max;
}

const tokenCache = new WeakMap<SearchableEvent, readonly string[]>();

/** Searchable words of an event (type, zone, city, country), normalised. Cached per event object. */
export function getSearchTokens(event: SearchableEvent): readonly string[] {
  const cached = tokenCache.get(event);
  if (cached) return cached;
  const tokens = [
    ...new Set([
      ...tokenize(event.type),
      ...tokenize(event.zone.name),
      ...tokenize(event.city.name),
      ...tokenize(event.city.country),
    ]),
  ];
  tokenCache.set(event, tokens);
  return tokens;
}

/** Every query token must match at least one event token. */
export function matchesSearchTokens(event: SearchableEvent, queryTokens: readonly string[]): boolean {
  if (queryTokens.length === 0) return true;
  const eventTokens = getSearchTokens(event);
  return queryTokens.every((q) => eventTokens.some((t) => tokenMatches(q, t)));
}

/**
 * Case-, accent- and small-typo-tolerant search over type, zone, city and country.
 * An empty or blank query matches everything.
 */
export function matchesSearch(event: SearchableEvent, query: string): boolean {
  return matchesSearchTokens(event, tokenize(query));
}
