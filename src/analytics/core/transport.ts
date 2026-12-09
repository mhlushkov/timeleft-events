import type { SerializedBatch } from './serializer';

/** Delivers one serialized batch. Rejects when the batch was not accepted, so the client re-queues it. */
export interface Transport {
  send(batch: SerializedBatch): Promise<void>;
}

export interface MockTransport extends Transport {
  /** Every batch accepted so far, oldest first. */
  readonly batches: readonly SerializedBatch[];
  /** While offline, `send` rejects (simulates network failure). */
  setOffline(offline: boolean): void;
  clear(): void;
}

export type BatchLogger = (batch: SerializedBatch) => void;

declare const __DEV__: boolean | undefined;

const devConsoleLogger: BatchLogger = (batch) => {
  console.log(`[analytics] sent batch of ${batch.count}`, batch.body);
};

function defaultLogger(): BatchLogger | null {
  return typeof __DEV__ !== 'undefined' && __DEV__ ? devConsoleLogger : null;
}

/** In-memory transport. Logs each batch to the console in `__DEV__` unless a logger (or null) is given. */
export function createMockTransport(options: { logger?: BatchLogger | null } = {}): MockTransport {
  const logger = options.logger === undefined ? defaultLogger() : options.logger;
  const batches: SerializedBatch[] = [];
  let offline = false;

  return {
    batches,
    async send(batch) {
      if (offline) throw new Error('MockTransport is offline');
      batches.push(batch);
      logger?.(batch);
    },
    setOffline(value) {
      offline = value;
    },
    clear() {
      batches.length = 0;
    },
  };
}
