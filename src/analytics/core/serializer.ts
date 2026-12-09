import type { AnyEnvelope } from './types';

export interface SerializedBatch {
  readonly contentType: string;
  readonly body: string | Uint8Array;
  /** Number of envelopes in the batch. */
  readonly count: number;
}

/** Turns a batch into a wire payload. JSON today; MessagePack can be dropped in later. */
export interface Serializer {
  serialize(batch: readonly AnyEnvelope[]): SerializedBatch;
  /** Inverse of `serialize`. Trusts its input: only for our own payloads (tests, dev tooling). */
  deserialize(body: SerializedBatch['body']): AnyEnvelope[];
}

export const jsonSerializer: Serializer = {
  serialize(batch) {
    return { contentType: 'application/json', body: JSON.stringify({ events: batch }), count: batch.length };
  },
  deserialize(body) {
    const text = typeof body === 'string' ? body : new TextDecoder().decode(body);
    return (JSON.parse(text) as { events: AnyEnvelope[] }).events;
  },
};
