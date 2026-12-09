import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { AnalyticsClient, EventName, TrackInput } from '../core';

const AnalyticsContext = createContext<AnalyticsClient | null>(null);

interface AnalyticsProviderProps {
  client: AnalyticsClient;
  children: ReactNode;
}

/**
 * Runs the client's periodic flush while mounted and flushes when the app goes to the background
 * (the OS may suspend or kill it after that, and the timer would never fire).
 */
export function AnalyticsProvider({ client, children }: AnalyticsProviderProps) {
  useEffect(() => {
    client.start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') void client.flush();
    });
    return () => {
      subscription.remove();
      client.stop();
    };
  }, [client]);

  return <AnalyticsContext.Provider value={client}>{children}</AnalyticsContext.Provider>;
}

export function useAnalytics(): AnalyticsClient {
  const client = useContext(AnalyticsContext);
  if (!client) throw new Error('useAnalytics must be used inside an AnalyticsProvider');
  return client;
}

/** The typed `track`: only catalog names, with their exact props. Stable for the client's lifetime. */
export function useTrack(): AnalyticsClient['track'] {
  return useAnalytics().track;
}

/**
 * Tracks `input` once per `key`: a screen view once its data is in, an impression once a block shows.
 * Pass null while there is nothing to track yet. A new `key` (e.g. another event id) tracks again.
 */
export function useTrackOnce<N extends EventName>(input: TrackInput<N> | null, key = '') {
  const track = useTrack();
  const trackedKey = useRef<string | null>(null);
  // No deps on purpose: `input` is a fresh object every render; the key decides.
  useEffect(() => {
    if (input === null || trackedKey.current === key) return;
    trackedKey.current = key;
    track(input);
  });
}
