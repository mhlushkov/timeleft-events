import { useEffect, useState } from 'react';

/**
 * Current time, refreshed every `intervalMs`. Status (upcoming → live → past) depends on it,
 * so a list left open moves events along without a refetch.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
