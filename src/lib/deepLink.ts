import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';

/**
 * Full deep link for a router path, e.g. `event/evt_1`:
 * - Expo Go: `exp://<host>:8081/--/event/evt_1`, the form Expo Go opens and expo-router parses.
 * - Build: `timeleftevents://event/evt_1`, from `Linking.createURL`.
 *
 * Why not `Linking.createURL` everywhere: it picks the scheme from `Constants.executionEnvironment`,
 * and Expo Go 58 on Android reports `"bare"` there (checked at runtime on Expo Go 58.0.6), so it
 * returns the custom scheme, which Expo Go cannot open. `isRunningInExpoGo` checks for Expo Go's
 * native module instead, the same check expo-router uses to parse `/--/` links.
 */
export function createAppURL(path: string): string {
  const hostUri = isRunningInExpoGo() ? Constants.expoConfig?.hostUri : undefined;
  if (hostUri) return `exp://${hostUri}/--/${path.replace(/^\//, '')}`;
  return Linking.createURL(path);
}
