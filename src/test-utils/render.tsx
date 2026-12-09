import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createAnalyticsClient, createMockTransport, jsonSerializer } from '@/analytics/core';
import { AnalyticsProvider } from '@/analytics/react';

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** An analytics client that keeps everything queued, for asserting on `pending()`. */
export function createTestAnalytics() {
  let n = 0;
  return createAnalyticsClient({
    transport: createMockTransport({ logger: null }),
    serializer: jsonSerializer,
    generateId: () => `id-${++n}`,
    now: () => Date.now(),
  });
}

/**
 * Renders with a fresh QueryClient (no retries or caching between tests), a fresh analytics client
 * and fixed safe-area insets. Network mode matches the app (`createQueryClient`).
 * Returns both clients so tests can trigger refetches and read tracked events.
 */
export async function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, networkMode: 'always' } },
  });
  const analytics = createTestAnalytics();
  const result = await render(
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <AnalyticsProvider client={analytics}>
        <QueryClientProvider client={client}>{ui}</QueryClientProvider>
      </AnalyticsProvider>
    </SafeAreaProvider>,
  );
  return { ...result, client, analytics };
}

export function mockFetchResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}
