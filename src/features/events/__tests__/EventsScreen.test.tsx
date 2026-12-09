import { onlineManager } from '@tanstack/react-query';
import { act, screen, userEvent } from '@testing-library/react-native';

import { APP_LOCALE } from '@/constants/Locale';

import { mockFetchResponse, renderWithClient } from '@/test-utils/render';

import EventsScreen from '../screens/EventsScreen';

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
    date: '2026-12-31T08:00:00Z',
    zone: { id: 10, name: 'Malasaña', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: null,
    capacity: 20,
    status: null,
  },
  {
    // Server says upcoming, but the date is before NOW: past, hidden from the default view.
    id: 'evt_old',
    type: 'brunch',
    date: '2025-03-01T10:00:00Z',
    zone: { id: 2, name: 'Marais', city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } } },
    booked: 3,
    capacity: 6,
    status: 'upcoming',
  },
  {
    // Started 30 minutes before NOW: live, listed before the upcoming ones.
    id: 'evt_live',
    type: 'drink',
    date: '2026-12-09T18:30:00Z',
    zone: { id: 3, name: 'Soho', city: { id: 11, name: 'London', country: { id: 3, name: 'UK' } } },
    booked: 10,
    capacity: 10,
    status: 'upcoming',
  },
  { id: 'evt_bad', type: 'drink', date: null, zone: null, booked: 1, capacity: 2, status: 'upcoming' },
];

const NOW = Date.parse('2026-12-09T19:00:00Z');

const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
});

describe('EventsScreen', () => {
  it('shows a loader, then the valid events', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);

    expect(screen.getByText('Loading events…')).toBeOnTheScreen();

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(screen.getByText('11th · Paris')).toBeOnTheScreen();
    expect(screen.getByText('2 spots left')).toBeOnTheScreen();
    expect(screen.getByText('Run')).toBeOnTheScreen();
    expect(screen.getByText('Availability unknown · 20 seats')).toBeOnTheScreen();
  });

  it('shows upcoming and live events by default, soonest first, in the city time zone', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);

    const cards = await screen.findAllByLabelText(/^(Dinner|Run|Drinks|Brunch),/);
    expect(cards.map((card) => card.props.accessibilityLabel)).toEqual([
      'Drinks, Wed 9 Dec at 18:30, Soho, London, Live, Full',
      // 19:00 UTC is 20:00 in Paris, 08:00 UTC is 09:00 in Madrid.
      'Dinner, Wed 30 Dec at 20:00, 11th, Paris, 2 spots left',
      'Run, Thu 31 Dec at 09:00, Malasaña, Madrid, Availability unknown · 20 seats',
    ]);
    expect(screen.queryByText('Brunch')).not.toBeOnTheScreen();
  });

  it('shows an error with a retry that shows the loader, then recovers', async () => {
    let resolveRetry: (response: Response) => void = () => {};
    fetchMock.mockResolvedValueOnce(mockFetchResponse(null, 500));
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (resolveRetry = resolve)));
    await renderWithClient(<EventsScreen />);

    expect(await screen.findByText('Couldn’t load events')).toBeOnTheScreen();
    expect(screen.getByText('Check your connection and try again.')).toBeOnTheScreen();

    const retry = screen.getByRole('button', { name: 'Retry loading events' });
    await userEvent.press(retry);

    expect(await screen.findByText('Loading events…')).toBeOnTheScreen();

    resolveRetry(mockFetchResponse(payload));

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('explains a broken payload differently from a network error', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    } as unknown as Response);
    await renderWithClient(<EventsScreen />);

    expect(await screen.findByText('Something went wrong on our side. Please try again later.')).toBeOnTheScreen();
  });

  it('shows an empty state when the API returns no events', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse([]));
    await renderWithClient(<EventsScreen />);

    expect(await screen.findByText('No events yet')).toBeOnTheScreen();
  });

  it('offline with cached events: says so with the load time, then reloads by itself on reconnect', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    expect(await screen.findByText('Dinner')).toBeOnTheScreen();

    await act(async () => onlineManager.setOnline(false));

    // Load time in the device zone, 24h, so compute it the way the app does.
    const loadedAt = new Intl.DateTimeFormat(APP_LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(NOW);
    expect(screen.getByText(`You’re offline. Showing events from ${loadedAt}`)).toBeOnTheScreen();
    expect(screen.getByText('Dinner')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Retry updating events' })).not.toBeOnTheScreen();

    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await act(async () => onlineManager.setOnline(true));

    expect(screen.queryByText(/You’re offline/)).not.toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('online but the refresh failed: keeps the events and offers a retry', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    const { client } = await renderWithClient(<EventsScreen />);
    expect(await screen.findByText('Dinner')).toBeOnTheScreen();

    fetchMock.mockResolvedValueOnce(mockFetchResponse(null, 503));
    await act(() => client.refetchQueries());

    expect(await screen.findByText('Couldn’t update events')).toBeOnTheScreen();
    expect(screen.getByText('Dinner')).toBeOnTheScreen();
    expect(screen.queryByText(/You’re offline/)).not.toBeOnTheScreen();

    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await userEvent.press(screen.getByRole('button', { name: 'Retry updating events' }));

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(screen.queryByText('Couldn’t update events')).not.toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
