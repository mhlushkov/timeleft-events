import { act, userEvent } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Share } from 'react-native';

import * as RootLayout from '@/app/_layout';
import EventRoute from '@/app/event/[id]';
import IndexRoute from '@/app/index';
import { mockFetchResponse } from '@/test-utils/render';

import { formatEventDate } from '../logic';

/** 2026-12-09T12:00:00Z: evt_1 is upcoming, evt_2 is live (started 1h ago). */
const NOW = Date.UTC(2026, 11, 9, 12, 0);

const payload = [
  {
    id: 'evt_1',
    type: 'dinner',
    date: '2026-12-30T19:00:00Z',
    zone: { id: 1, name: '11th', city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } } },
    booked: 4,
    capacity: 6,
    status: 'upcoming',
  },
  {
    id: 'evt_2',
    type: ' RUN ',
    date: '2026-12-09T11:00:00Z',
    zone: { id: 10, name: 'Malasaña', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: null,
    capacity: 20,
    status: 'past',
  },
];

// createURL needs the Expo manifest, which jest does not have. Stub only it, with the Expo Go URL format.
jest.mock('expo-linking', () => ({
  ...jest.requireActual<typeof import('expo-linking')>('expo-linking'),
  createURL: jest.fn((path: string) => `exp://127.0.0.1:8081/--/${path}`),
}));

const routes = { _layout: RootLayout, index: IndexRoute, 'event/[id]': EventRoute };

const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(mockFetchResponse(payload));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  // renderRouter switches to fake timers and keeps the current (fake) clock.
  jest.useFakeTimers({ now: NOW });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('EventDetailScreen', () => {
  it('opens from a cold deep link and shows the event in its city time zone', async () => {
    await renderRouter(routes, { initialUrl: '/event/evt_1' });

    expect(screen.getByText('Loading event…')).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: 'Dinner' })).toBeOnTheScreen();

    expect(screen.getByText('Upcoming')).toBeOnTheScreen();
    expect(screen.getByText(formatEventDate(Date.parse('2026-12-30T19:00:00Z'), 'Europe/Paris'))).toBeOnTheScreen();
    expect(screen.getByText('Local time in Paris')).toBeOnTheScreen();
    expect(screen.getByText('11th')).toBeOnTheScreen();
    expect(screen.getByText('Paris, France')).toBeOnTheScreen();
    expect(screen.getByText('Almost full · 2 spots left')).toBeOnTheScreen();
    expect(screen.getByText('4 of 6 booked')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens from a card tap, reusing the cached list', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await userEvent.press(await screen.findByRole('button', { name: /^Run,/ }));

    expect(screen).toHavePathname('/event/evt_2');
    expect(await screen.findByRole('header', { name: 'Run' })).toBeOnTheScreen();
    // Date wins over the server's "past": it started an hour ago.
    expect(screen.getByText('Happening now')).toBeOnTheScreen();
    expect(screen.getByText('Availability unknown')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens a stale cache at once and refreshes it in the background (same 60s rule as the list)', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await screen.findByRole('button', { name: /^Run,/ });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => jest.advanceTimersByTime(61_000));
    await userEvent.press(screen.getByRole('button', { name: /^Run,/ }));

    // Cached data on screen straight away, no loader, while the refetch runs.
    expect(await screen.findByRole('header', { name: 'Run' })).toBeOnTheScreen();
    expect(screen.queryByText('Loading event…')).not.toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('moves the status along while the screen is open', async () => {
    // evt_2 started at 11:00: live until 13:00, NOW is 12:00.
    await renderRouter(routes, { initialUrl: '/event/evt_2' });
    expect(await screen.findByText('Happening now')).toBeOnTheScreen();

    await act(async () => jest.advanceTimersByTime(60 * 60_000));

    expect(screen.getByText('Past event')).toBeOnTheScreen();
    expect(screen.queryByText('Happening now')).not.toBeOnTheScreen();
  });

  it('shows not found for an unknown id, with a way back to the list', async () => {
    await renderRouter(routes, { initialUrl: '/event/evt_missing' });

    expect(await screen.findByText('Event not found')).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: 'Back to events' }));

    expect(screen).toHavePathname('/');
    expect(await screen.findByRole('button', { name: /^Dinner,/ })).toBeOnTheScreen();
  });

  it('shares a readable message with the deep link', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await renderRouter(routes, { initialUrl: '/event/evt_1' });

    await userEvent.press(await screen.findByRole('button', { name: 'Share Dinner in Paris' }));

    expect(share).toHaveBeenCalledTimes(1);
    const [content] = share.mock.calls[0]!;
    expect(Linking.createURL).toHaveBeenCalledWith('event/evt_1');
    expect(content).toMatchObject({ title: 'Dinner in Paris' });
    expect('message' in content && content.message).toBe(
      [
        'Join me at this Timeleft dinner!',
        'Dinner in Paris, 11th',
        `${formatEventDate(Date.parse('2026-12-30T19:00:00Z'), 'Europe/Paris')} (Paris time)`,
        'exp://127.0.0.1:8081/--/event/evt_1',
      ].join('\n')
    );
  });
});
