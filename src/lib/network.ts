import { onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';

/** Offline only when the OS says so. Unknown (undefined) counts as online, so we never block a fetch on a guess. */
export function isOnlineState(state: NetworkState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

/**
 * Feed the OS network state into TanStack's `onlineManager`. React Native has no `online` event,
 * so without this TanStack always thinks it is online and never refetches on reconnect.
 */
export function bindOnlineManagerToNetwork(): void {
  onlineManager.setEventListener((setOnline) => {
    getNetworkStateAsync()
      .then((state) => setOnline(isOnlineState(state)))
      .catch(() => {
        // Keep the current value: unknown is treated as online.
      });
    const subscription = addNetworkStateListener((state) => setOnline(isOnlineState(state)));
    return () => subscription.remove();
  });
}

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const getSnapshot = () => onlineManager.isOnline();

/** Current online state, as TanStack sees it. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot);
}
