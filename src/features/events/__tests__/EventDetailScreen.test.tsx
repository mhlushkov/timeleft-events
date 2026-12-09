import { act, userEvent } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Share } from 'react-native';

import * as RootLayout from '@/app/_layout';
import EventRoute from '@/app/event/[id]';
import IndexRoute from '@/app/index';
import { mockFetchResponse } from '@/test-utils/render';

import { APP_LOCALE } from '@/constants/Locale';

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
  {
    id: 'evt_3',
    type: 'drink',
    date: '2026-12-20T20:00:00Z',
    zone: { id: 3, name: 'Soho', city: { id: 11, name: 'London', country: { id: 3, name: 'UK' } } },
    booked: 2,
    capacity: 8,
    status: 'cancelled',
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

    // 19:00 UTC is 20:00 in Paris: 24-hour city time, labelled with the city.
    expect(screen.getByText('Wednesday, 30 December')).toBeOnTheScreen();
    expect(screen.getByText('20:00')).toBeOnTheScreen();
    expect(screen.getByText('Paris time')).toBeOnTheScreen();
    expect(screen.getByText(/^In 21 days/)).toBeOnTheScreen();
    // Upcoming is the normal case: no status banner.
    expect(screen.queryByText(/Happening now|already happened|was cancelled/)).not.toBeOnTheScreen();
    expect(screen.getByText('11th')).toBeOnTheScreen();
    expect(screen.getByText('Paris, France')).toBeOnTheScreen();
    expect(screen.getByText('4 of 6 booked')).toBeOnTheScreen();
    expect(screen.getByText('2 spots left')).toBeOnTheScreen();
    expect(screen.getByLabelText('4 of 6 seats booked')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens from a card tap, reusing the cached list', async () => {
    await renderRouter(routes, { initialUrl: '/' });

    await userEvent.press(await screen.findByRole('button', { name: /^Run,/ }));

    expect(screen).toHavePathname('/event/evt_2');
    expect(await screen.findByRole('header', { name: 'Run' })).toBeOnTheScreen();
    // Date wins over the server's "past": it started an hour ago (11:00 UTC = 12:00 in Madrid).
    expect(screen.getByText('Happening now · started at 12:00')).toBeOnTheScreen();
    expect(screen.getByText('20 seats')).toBeOnTheScreen();
    expect(screen.getByText('Availability unknown · 20 seats')).toBeOnTheScreen();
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
    expect(await screen.findByText('Happening now · started at 12:00')).toBeOnTheScreen();

    await act(async () => jest.advanceTimersByTime(60 * 60_000));

    expect(screen.getByText('This event has already happened')).toBeOnTheScreen();
    expect(screen.queryByText(/Happening now/)).not.toBeOnTheScreen();
  });

  it('a cancelled event says so, strikes the time and hides the capacity card', async () => {
    await renderRouter(routes, { initialUrl: '/event/evt_3' });

    expect(await screen.findByText('This event was cancelled')).toBeOnTheScreen();
    expect(screen.getByText('20:00')).toHaveStyle({ textDecorationLine: 'line-through' });
    expect(screen.getByText('London time')).toBeOnTheScreen();
    expect(screen.queryByText('2 of 8 booked')).not.toBeOnTheScreen();
    expect(screen.queryByText('Not taking guests')).not.toBeOnTheScreen();
  });

  it('shows not found for an unknown id, with a way back to the list', async () => {
    await renderRouter(routes, { initialUrl: '/event/evt_missing' });

    expect(await screen.findByText('This event isn’t available')).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: 'Browse events' }));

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
        // Same 24-hour app locale as the screen, not the device's.
        `${formatEventDate(Date.parse('2026-12-30T19:00:00Z'), 'Europe/Paris', APP_LOCALE)} (Paris time)`,
        'exp://127.0.0.1:8081/--/event/evt_1',
      ].join('\n')
    );
  });
});
