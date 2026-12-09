import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import 'react-native-reanimated';

import { AnalyticsProvider } from '@/analytics/react';
import { useColorScheme } from '@/components/useColorScheme';
import { Colors } from '@/constants/Colors';
import { analytics } from '@/lib/analytics';
import { bindOnlineManagerToNetwork } from '@/lib/network';
import { bindQueryFocusToAppState, createQueryClient } from '@/lib/queryClient';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

// A cold deep link to an event still gets the list underneath, so "back" works.
export const unstable_settings = { anchor: 'index' };

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [queryClient] = useState(createQueryClient);

  useEffect(bindQueryFocusToAppState, []);
  useEffect(bindOnlineManagerToNetwork, []);

  const navigationTheme = useMemo(() => {
    const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
    const c = Colors[colorScheme];
    return {
      ...base,
      colors: { ...base.colors, primary: c.accent, background: c.background, card: c.surface, text: c.text, border: c.border },
    };
  }, [colorScheme]);

  return (
    <AnalyticsProvider client={analytics}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          <Stack>
            {/* iOS: large title over a see-through header; the list scrolls under it (contentInsetAdjustmentBehavior). */}
            <Stack.Screen
              name="index"
              options={{
                title: 'Events',
                headerLargeTitle: Platform.OS === 'ios',
                headerTransparent: Platform.OS === 'ios',
                headerShadowVisible: false,
              }}
            />
            <Stack.Screen name="event/[id]" options={{ title: 'Event', headerBackTitle: 'Events' }} />
            <Stack.Screen name="similar" options={{ title: 'Similar events' }} />
          </Stack>
        </ThemeProvider>
      </QueryClientProvider>
    </AnalyticsProvider>
  );
}
