// expo-network has no Jest mock: its native listener returns nothing, so cleanup in the root layout
// (onlineManager binding) would crash any test that renders it. Default: online, removable listener.
// Tests that care about network state override this with their own jest.mock.
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(() => Promise.resolve({ isConnected: true, isInternetReachable: true })),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// expo-crypto's native module is auto-mocked and its randomUUID returns undefined. Use Node's.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<{ randomUUID: () => string }>('crypto').randomUUID(),
}));
