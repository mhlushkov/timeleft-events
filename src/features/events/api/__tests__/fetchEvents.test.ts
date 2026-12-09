import { Platform } from 'react-native';

import { mockFetchResponse } from '@/test-utils/render';
import { EventsPayloadError, EventsRequestError, fetchEvents } from '../fetchEvents';

function mockFetch(response: Response) {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

/** A 200 response whose body read rejects with `error`. */
function bodyReadFails(error: unknown) {
  return { ok: true, status: 200, json: () => Promise.reject(error) } as Response;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('fetchEvents', () => {
  it('asks the server to revalidate instead of trusting the hour-long HTTP cache', async () => {
    mockFetch(mockFetchResponse([]));
    await fetchEvents();
    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: { 'Cache-Control': 'max-age=0' } }),
    );
  });

  it('sends no Cache-Control header on web (not CORS-safelisted: it would force a preflight)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    mockFetch(mockFetchResponse([]));
    await fetchEvents();
    expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: undefined }));
  });

  it('throws a retryable request error on a non-2xx response', async () => {
    mockFetch(mockFetchResponse(null, 503));
    await expect(fetchEvents()).rejects.toBeInstanceOf(EventsRequestError);
  });

  it('throws a non-retryable payload error when the body is not JSON', async () => {
    mockFetch(bodyReadFails(new SyntaxError('Unexpected token <')));
    const error = await fetchEvents().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EventsPayloadError);
    expect((error as EventsPayloadError).retryable).toBe(false);
  });

  it('throws a payload error when the JSON is not an event list', async () => {
    mockFetch(mockFetchResponse({ not: 'a list' }));
    await expect(fetchEvents()).rejects.toBeInstanceOf(EventsPayloadError);
  });

  it.each([
    ['a dropped connection', new TypeError('Network request failed')],
    ['an abort', Object.assign(new Error('Aborted'), { name: 'AbortError' })],
  ])('passes %s while reading the body through unchanged', async (_label, readError) => {
    mockFetch(bodyReadFails(readError));
    const error = await fetchEvents().catch((e: unknown) => e);
    expect(error).toBe(readError);
    expect(error).not.toBeInstanceOf(EventsPayloadError);
  });
});
