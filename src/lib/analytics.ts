import { randomUUID } from 'expo-crypto';

import { createAnalyticsClient, createMockTransport, jsonSerializer, type SerializedBatch } from '@/analytics/core';

/** One line per event, so a batch reads at a glance in the Metro console. */
function logBatch(batch: SerializedBatch) {
  const lines = jsonSerializer
    .deserialize(batch.body)
    .map((e) => `  ${e.name}  ${e.elementId}  ${e.relatedEventId ?? '-'}  ${JSON.stringify(e.props)}`);
  console.log(`[analytics] sent batch of ${batch.count}\n${lines.join('\n')}`);
}

// Dev builds show each "sent" batch in Metro; tests and release builds stay quiet.
const showBatches = __DEV__ && process.env.NODE_ENV !== 'test';

/**
 * The app's analytics client: batches every 20s (and on background, see AnalyticsProvider)
 * to a mock transport until there is a real endpoint.
 */
export const analytics = createAnalyticsClient({
  transport: createMockTransport({ logger: showBatches ? logBatch : null }),
  serializer: jsonSerializer,
  generateId: randomUUID,
  now: Date.now,
  onError: (error) => {
    if (showBatches) console.warn('[analytics] flush failed, batch re-queued', error);
  },
});
