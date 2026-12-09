import { screen, userEvent } from '@testing-library/react-native';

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
  { id: 'evt_bad', type: 'drink', date: null, zone: null, booked: 1, capacity: 2, status: 'upcoming' },
];

const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('EventsScreen', () => {
  it('shows a loader, then the valid events', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);

    expect(screen.getByText('Loading events…')).toBeOnTheScreen();

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(screen.getByText('11th · Paris')).toBeOnTheScreen();
    expect(screen.getByText('4 of 6 booked')).toBeOnTheScreen();
    expect(screen.getByText('Run')).toBeOnTheScreen();
    expect(screen.getByText('Availability unknown')).toBeOnTheScreen();
    expect(screen.queryByText('Drink')).not.toBeOnTheScreen();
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
});
