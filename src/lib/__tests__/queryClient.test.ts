import { onlineManager } from '@tanstack/react-query';

import { EventsPayloadError, EventsRequestError } from '@/features/events/api/fetchEvents';

import { shouldRetry } from '../queryClient';

describe('shouldRetry', () => {
  it('retries transient errors up to twice', () => {
    const error = new EventsRequestError(503);
    expect([0, 1, 2].map((count) => shouldRetry(count, error))).toEqual([true, true, false]);
  });

  it('never retries an error marked non-retryable', () => {
    expect(shouldRetry(0, new EventsPayloadError(new SyntaxError('Unexpected token <')))).toBe(false);
  });

  it('treats unknown thrown values as retryable', () => {
    expect(shouldRetry(0, null)).toBe(true);
    expect(shouldRetry(0, 'boom')).toBe(true);
  });

  it('does not retry while offline', () => {
    onlineManager.setOnline(false);
    try {
      expect(shouldRetry(0, new EventsRequestError(503))).toBe(false);
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
