import type { ImpressionEventName } from './types';

export interface ImpressionDeduper {
  /** True the first time a (name, eventId) pair is seen, false afterwards until `reset`. */
  shouldFire(name: ImpressionEventName, eventId: string): boolean;
  /** Starts a new list session (e.g. after refresh or a new query). */
  reset(): void;
}

export function createImpressionDeduper(): ImpressionDeduper {
  const seen = new Set<string>();
  return {
    shouldFire(name, eventId) {
      const key = `${name}\u0000${eventId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    reset() {
      seen.clear();
    },
  };
}
