import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus, Platform } from 'react-native';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Availability changes, but not second to second.
        staleTime: 60_000,
        retry: 2,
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
