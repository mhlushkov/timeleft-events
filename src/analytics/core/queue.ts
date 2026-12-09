import { ANALYTICS_CATALOG } from './catalog';
import type { Serializer } from './serializer';
import type { Transport } from './transport';
import type { AnalyticsEnvelope, AnyEnvelope, EventName, EventPropsOf, TrackInput } from './types';

export const DEFAULT_FLUSH_INTERVAL_MS = 20_000;
export const DEFAULT_MAX_QUEUE = 1_000;

export interface AnalyticsClientOptions {
  transport: Transport;
  serializer: Serializer;
  /** UUID generator. The app passes expo-crypto `randomUUID`; tests pass a deterministic one. */
  generateId: () => string;
  /** Clock in epoch ms. Injected so core never reads the time itself. */
  now: () => number;
  flushIntervalMs?: number;
  /** Queue cap. Above it the oldest envelopes are dropped. */
  maxQueue?: number;
  /** Called when a flush fails (the batch is re-queued). */
  onError?: (error: unknown) => void;
}

export type FlushResult =
  | { status: 'empty' }
  | { status: 'sent'; count: number }
  | { status: 'failed'; count: number; error: unknown };

export interface AnalyticsClient {
  track<N extends EventName>(input: TrackInput<N>): AnalyticsEnvelope<N>;
  /** Sends everything queued as one batch. Concurrent calls share the in-flight flush. Never rejects. */
  flush(): Promise<FlushResult>;
  /** Starts the periodic flush. Idempotent. */
  start(): void;
  /** Stops the periodic flush. Queued envelopes stay queued. */
  stop(): void;
  /** Snapshot of queued (not yet sent) envelopes, oldest first. */
  pending(): readonly AnyEnvelope[];
}

export function createAnalyticsClient(options: AnalyticsClientOptions): AnalyticsClient {
  const {
    transport,
    serializer,
    generateId,
    now,
    flushIntervalMs = DEFAULT_FLUSH_INTERVAL_MS,
    maxQueue = DEFAULT_MAX_QUEUE,
    onError,
  } = options;

  let queue: AnyEnvelope[] = [];
  let inFlight: Promise<FlushResult> | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  function trimToCap() {
    if (queue.length > maxQueue) queue = queue.slice(queue.length - maxQueue);
  }

  async function sendQueued(): Promise<FlushResult> {
    if (queue.length === 0) return { status: 'empty' };
    const batch = queue;
    queue = [];
    try {
      await transport.send(serializer.serialize(batch));
      return { status: 'sent', count: batch.length };
    } catch (error) {
      // Put the batch back ahead of anything tracked meanwhile; the cap drops the oldest.
      queue = [...batch, ...queue];
      trimToCap();
      onError?.(error);
      return { status: 'failed', count: batch.length, error };
    }
  }

  const client: AnalyticsClient = {
    track<N extends EventName>(input: TrackInput<N>): AnalyticsEnvelope<N> {
      const envelope: AnalyticsEnvelope<N> = {
        id: generateId(),
        name: input.name,
        kind: ANALYTICS_CATALOG[input.name].kind,
        elementId: input.elementId,
        relatedEventId: input.relatedEventId,
        timestamp: now(),
        props: (input.props ?? {}) as EventPropsOf<N>,
      };
      queue.push(envelope as AnyEnvelope);
      trimToCap();
      return envelope;
    },

    flush() {
      if (!inFlight) {
        inFlight = sendQueued().finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    },

    start() {
      if (timer !== null) return;
      timer = setInterval(() => {
        void client.flush();
      }, flushIntervalMs);
    },

    stop() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
    },

    pending() {
      return [...queue];
    },
  };
  return client;
}
