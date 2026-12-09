import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus, Platform } from 'react-native';

const MAX_RETRIES = 2;

/**
 * Errors can opt out of retries with `retryable: false` (e.g. a broken payload stays broken).
 * Offline, retrying only delays the error: the reconnect refetch takes over instead.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const retryable = (error as { retryable?: unknown } | null)?.retryable !== false;
  return retryable && failureCount < MAX_RETRIES && onlineManager.isOnline();
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Availability changes, but not second to second.
        staleTime: 60_000,
        retry: shouldRetry,
        // Fail fast offline instead of pausing: the screen shows cached data with an offline
        // banner, or the error state when there is nothing cached. Reconnect still refetches.
        networkMode: 'always',
      },
    },
  });
}

/** React Native has no window focus: refetch stale queries when the app comes to the foreground. */
export function bindQueryFocusToAppState(): () => void {
  const onChange = (status: AppStateStatus) => {
    if (Platform.OS !== 'web') focusManager.setFocused(status === 'active');
  };
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}
