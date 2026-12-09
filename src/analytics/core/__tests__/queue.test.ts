import { createSequentialIds } from '../__fixtures__/sequentialIds';
import { createAnalyticsClient, DEFAULT_FLUSH_INTERVAL_MS, type AnalyticsClientOptions } from '../queue';
import { jsonSerializer } from '../serializer';
import { createMockTransport, type MockTransport } from '../transport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);

function setup(overrides: Partial<AnalyticsClientOptions> = {}) {
  const transport = createMockTransport({ logger: null });
  let clock = T0;
  const client = createAnalyticsClient({
    transport,
    serializer: jsonSerializer,
    generateId: createSequentialIds(),
    now: () => clock,
    ...overrides,
  });
  const advanceClock = (ms: number) => {
    clock += ms;
  };
  return { client, transport, advanceClock };
}

const batchSizes = (transport: MockTransport) => transport.batches.map((b) => b.count);

function trackClick(client: ReturnType<typeof setup>['client'], eventId = 'evt_1') {
  return client.track({
    name: 'TML_event_card_click',
    elementId: 'event_card',
    relatedEventId: eventId,
    props: { position: 0 },
  });
}

describe('track', () => {
  it('builds a complete envelope', () => {
    const { client } = setup();
    const envelope = trackClick(client, 'evt_42');
    expect(envelope).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      name: 'TML_event_card_click',
      kind: 'click',
      elementId: 'event_card',
      relatedEventId: 'evt_42',
      timestamp: T0,
      props: { position: 0 },
    });
    expect(envelope.id).toMatch(UUID);
    expect(client.pending()).toEqual([envelope]);
  });

  it('keeps relatedEventId explicit when null and defaults props to {}', () => {
    const { client } = setup();
    const envelope = client.track({ name: 'TML_event_list_refresh', elementId: 'event_list', relatedEventId: null });
    expect(envelope).toHaveProperty('relatedEventId', null);
    expect(envelope.props).toEqual({});
    expect(envelope.kind).toBe('click');
  });

  it('gives every envelope a unique id and its own timestamp', () => {
    const { client, advanceClock } = setup();
    const a = trackClick(client);
    advanceClock(1_000);
    const b = trackClick(client);
    expect(a.id).not.toBe(b.id);
    expect(b.timestamp - a.timestamp).toBe(1_000);
  });

  it('drops the oldest above maxQueue', () => {
    const { client } = setup({ maxQueue: 3 });
    for (const id of ['a', 'b', 'c', 'd', 'e']) trackClick(client, id);
    expect(client.pending().map((e) => e.relatedEventId)).toEqual(['c', 'd', 'e']);
  });
});

describe('flush', () => {
  it('sends everything queued as one batch and empties the queue', async () => {
    const { client, transport } = setup();
    trackClick(client, 'a');
    trackClick(client, 'b');
    await expect(client.flush()).resolves.toEqual({ status: 'sent', count: 2 });
    expect(batchSizes(transport)).toEqual([2]);
    expect(client.pending()).toEqual([]);
  });

  it('does not send an empty batch', async () => {
    const { client, transport } = setup();
    await expect(client.flush()).resolves.toEqual({ status: 'empty' });
    expect(transport.batches).toHaveLength(0);
  });

  it('shares one in-flight flush between concurrent calls', async () => {
    const send = jest.fn(() => Promise.resolve());
    const { client } = setup({ transport: { send } });
    trackClick(client);
    const first = client.flush();
    const second = client.flush();
    expect(first).toBe(second);
    await first;
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('re-queues a failed batch ahead of newer events, reports the error, and retries it later', async () => {
    const onError = jest.fn();
    const { client, transport } = setup({ onError });
    trackClick(client, 'a');
    transport.setOffline(true);

    const pendingFlush = client.flush();
    trackClick(client, 'b'); // tracked while the send is in flight
    const result = await pendingFlush;

    expect(result).toMatchObject({ status: 'failed', count: 1 });
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    expect(client.pending().map((e) => e.relatedEventId)).toEqual(['a', 'b']);

    transport.setOffline(false);
    await client.flush();
    expect(client.pending()).toEqual([]);
    const sent = jsonSerializer.deserialize(transport.batches[0]!.body);
    expect(sent.map((e) => e.relatedEventId)).toEqual(['a', 'b']);
  });

  it('re-queue respects maxQueue by dropping the oldest', async () => {
    const send = jest.fn(() => Promise.reject(new Error('down')));
    const { client } = setup({ transport: { send }, maxQueue: 3 });
    trackClick(client, 'a');
    trackClick(client, 'b');
    const pendingFlush = client.flush();
    trackClick(client, 'c');
    trackClick(client, 'd');
    await pendingFlush;
    expect(client.pending().map((e) => e.relatedEventId)).toEqual(['b', 'c', 'd']);
  });

  it('treats a serializer error as a failed flush and keeps the events', async () => {
    const serializer = {
      ...jsonSerializer,
      serialize: () => {
        throw new Error('boom');
      },
    };
    const { client } = setup({ serializer });
    trackClick(client);
    await expect(client.flush()).resolves.toMatchObject({ status: 'failed', count: 1 });
    expect(client.pending()).toHaveLength(1);
  });
});

describe('periodic flush', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('flushes every 20s by default after start()', async () => {
    const { client, transport } = setup();
    client.start();
    trackClick(client, 'a');

    await jest.advanceTimersByTimeAsync(DEFAULT_FLUSH_INTERVAL_MS - 1);
    expect(transport.batches).toHaveLength(0);

    await jest.advanceTimersByTimeAsync(1);
    expect(batchSizes(transport)).toEqual([1]);

    trackClick(client, 'b');
    trackClick(client, 'c');
    await jest.advanceTimersByTimeAsync(DEFAULT_FLUSH_INTERVAL_MS);
    expect(batchSizes(transport)).toEqual([1, 2]);

    client.stop();
  });

  it('skips empty ticks, honours a custom interval, and start() is idempotent', async () => {
    const send = jest.fn(() => Promise.resolve());
    const { client } = setup({ transport: { send }, flushIntervalMs: 5_000 });
    client.start();
    client.start();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(send).not.toHaveBeenCalled();

    trackClick(client);
    await jest.advanceTimersByTimeAsync(5_000);
    expect(send).toHaveBeenCalledTimes(1);
    client.stop();
  });

  it('stop() halts the timer but keeps queued events', async () => {
    const { client, transport } = setup();
    client.start();
    client.stop();
    trackClick(client);
    await jest.advanceTimersByTimeAsync(3 * DEFAULT_FLUSH_INTERVAL_MS);
    expect(transport.batches).toHaveLength(0);
    expect(client.pending()).toHaveLength(1);
  });
});
