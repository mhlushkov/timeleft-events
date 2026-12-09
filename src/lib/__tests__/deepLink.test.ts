import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';

import { createAppURL } from '../deepLink';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { hostUri: '192.168.1.20:8081' } } }));
jest.mock('expo-linking', () => ({ createURL: jest.fn((path: string) => `timeleftevents://${path}`) }));

const inExpoGo = jest.mocked(isRunningInExpoGo);
const expoConfig = Constants.expoConfig as { hostUri?: string };

beforeEach(() => {
  jest.clearAllMocks();
  expoConfig.hostUri = '192.168.1.20:8081';
});

describe('createAppURL', () => {
  it.each([
    ['event/evt_1', 'exp://192.168.1.20:8081/--/event/evt_1'],
    ['/event/evt_1', 'exp://192.168.1.20:8081/--/event/evt_1'],
  ])('Expo Go: %j → %j, without asking createURL (it returns the custom scheme there)', (path, expected) => {
    inExpoGo.mockReturnValue(true);

    expect(createAppURL(path)).toBe(expected);
    expect(Linking.createURL).not.toHaveBeenCalled();
  });

  it('build: uses createURL (custom scheme)', () => {
    inExpoGo.mockReturnValue(false);

    expect(createAppURL('event/evt_1')).toBe('timeleftevents://event/evt_1');
  });

  it('Expo Go without a dev server host: falls back to createURL', () => {
    inExpoGo.mockReturnValue(true);
    delete expoConfig.hostUri;

    expect(createAppURL('event/evt_1')).toBe('timeleftevents://event/evt_1');
  });
});
