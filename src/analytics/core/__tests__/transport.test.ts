import { createMockTransport } from '../transport';

const batch = { contentType: 'application/json', body: '{"events":[]}', count: 0 };

describe('createMockTransport', () => {
  it('records each batch and passes it to the logger', async () => {
    const logger = jest.fn();
    const transport = createMockTransport({ logger });
    await transport.send(batch);
    expect(transport.batches).toEqual([batch]);
    expect(logger).toHaveBeenCalledWith(batch);
  });

  it('rejects while offline and records nothing', async () => {
    const transport = createMockTransport({ logger: null });
    transport.setOffline(true);
    await expect(transport.send(batch)).rejects.toThrow('offline');
    expect(transport.batches).toEqual([]);
  });

  it('logs to the console in __DEV__ by default', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    await createMockTransport().send(batch);
    expect(log).toHaveBeenCalledWith('[analytics] sent batch of 0', batch.body);
    log.mockRestore();
  });

  it('clear() empties the recorded batches', async () => {
    const transport = createMockTransport({ logger: null });
    await transport.send(batch);
    transport.clear();
    expect(transport.batches).toEqual([]);
  });
});
