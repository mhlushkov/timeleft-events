import { onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';

import { bindOnlineManagerToNetwork, isOnlineState } from '../network';

jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(),
  addNetworkStateListener: jest.fn(),
}));

const getState = jest.mocked(getNetworkStateAsync);
const addListener = jest.mocked(addNetworkStateListener);

describe('isOnlineState', () => {
  it.each<[string, NetworkState, boolean]>([
    ['connected and reachable', { isConnected: true, isInternetReachable: true }, true],
    ['not connected', { isConnected: false, isInternetReachable: false }, false],
    ['connected, no internet', { isConnected: true, isInternetReachable: false }, false],
    ['unknown', {}, true],
  ])('%s → %s', (_label, state, expected) => {
    expect(isOnlineState(state)).toBe(expected);
  });
});

describe('bindOnlineManagerToNetwork', () => {
  let emit: (state: NetworkState) => void = () => {};
  const remove = jest.fn();

  beforeEach(() => {
    addListener.mockImplementation((listener) => {
      emit = listener;
      return { remove } as unknown as ReturnType<typeof addNetworkStateListener>;
    });
  });

  afterEach(() => {
    onlineManager.setEventListener(() => undefined);
    onlineManager.setOnline(true);
  });

  it('starts from the current network state and follows changes', async () => {
    getState.mockResolvedValue({ isConnected: false, isInternetReachable: false });
    bindOnlineManagerToNetwork();
    await Promise.resolve();
    await Promise.resolve();
    expect(onlineManager.isOnline()).toBe(false);

    emit({ isConnected: true, isInternetReachable: true });
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('removes the native listener when replaced', () => {
    getState.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    bindOnlineManagerToNetwork();
    onlineManager.setEventListener(() => undefined);
    expect(remove).toHaveBeenCalled();
  });
});
