import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { AnalyticsClient } from '@/analytics/core';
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
  {
    id: 'evt_zrh',
    // Not a type we style: shows as "Event".
    type: 'coffee',
    date: '2027-01-05T18:00:00Z',
    zone: { id: 20, name: 'Kreis 4', city: { id: 10, name: 'Zürich', country: { id: 4, name: 'Switzerland' } } },
    booked: 1,
    capacity: 6,
    status: 'upcoming',
  },
  { id: 'evt_bad', type: 'drink', date: null, zone: null, booked: 1, capacity: 2, status: 'upcoming' },
];

/**
 * Card accessibility labels in on-screen order. FlashList recycles cells and positions them
 * absolutely, so after a re-sort the render tree order is not the list order: sort by `top`.
 */
async function cardLabels(): Promise<string[]> {
  const cards = await screen.findAllByRole('button', { name: /^(Dinner|Run|Drinks|Brunch|Event),/ });
  const top = (card: (typeof cards)[number]) => Number(StyleSheet.flatten(card.parent?.props.style)?.top ?? 0);
  return [...cards].sort((a, b) => top(a) - top(b)).map((card) => String(card.props.accessibilityLabel));
}

const NOW = Date.parse('2026-12-09T19:00:00Z');

/** Tracked events other than card impressions (FlashList lays out cells in tests, so those fire too). */
const nonImpressions = (analytics: AnalyticsClient) =>
  analytics
    .pending()
    .filter((e) => e.name !== 'TML_event_card_impression')
    .map((e) => [e.name, e.elementId, e.relatedEventId, e.props]);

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

    expect(screen.getByLabelText('Loading events')).toBeOnTheScreen();

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(screen.getByText('11th · Paris')).toBeOnTheScreen();
    expect(screen.getByText('2 spots left')).toBeOnTheScreen();
    expect(screen.getByText('Run')).toBeOnTheScreen();
    expect(screen.getByText('Availability unknown · 20 seats')).toBeOnTheScreen();
  });

  it('shows upcoming and live events by default, soonest first, in the city time zone', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);

    expect(await cardLabels()).toEqual([
      'Drinks, Wed 9 Dec at 18:30, Soho, London, Live, Full',
      // 19:00 UTC is 20:00 in Paris, 08:00 UTC is 09:00 in Madrid.
      'Dinner, Wed 30 Dec at 20:00, 11th, Paris, 2 spots left',
      'Run, Thu 31 Dec at 09:00, Malasaña, Madrid, Availability unknown · 20 seats',
      'Event, Tue 5 Jan at 19:00, Kreis 4, Zürich, 5 spots left',
    ]);
    expect(screen.queryByText('Brunch')).not.toBeOnTheScreen();
  });

  it('shows an error with a retry that shows the loader, then recovers', async () => {
    let resolveRetry: (response: Response) => void = () => {};
    fetchMock.mockResolvedValueOnce(mockFetchResponse(null, 500));
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (resolveRetry = resolve)));
    const { analytics } = await renderWithClient(<EventsScreen />);

    expect(await screen.findByText('Couldn’t load events')).toBeOnTheScreen();
    expect(screen.getByText('Check your connection and try again.')).toBeOnTheScreen();

    const retry = screen.getByRole('button', { name: 'Retry loading events' });
    await userEvent.press(retry);

    expect(await screen.findByLabelText('Loading events')).toBeOnTheScreen();

    resolveRetry(mockFetchResponse(payload));

    expect(await screen.findByText('Dinner')).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(nonImpressions(analytics)).toEqual([
      ['TML_retry_click', 'error_retry', null, { screen: 'list' }],
      ['TML_event_list_view', 'event_list', null, { resultCount: 4 }],
    ]);
  });

  it('tracks one impression per card, even when the cards re-render', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    const { analytics } = await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');
    // A card counts as seen after 500ms on screen.
    const waitPastMinimumViewTime = () => act(() => new Promise((resolve) => setTimeout(resolve, 600)));
    await waitPastMinimumViewTime();

    // Live off and on again: the same four cards come back, and stay long enough to count again.
    await userEvent.press(screen.getByRole('button', { name: 'Live, 1 event' }));
    await waitPastMinimumViewTime();
    await userEvent.press(screen.getByRole('button', { name: 'Live, 1 event' }));
    await screen.findByText('4 events');
    await waitPastMinimumViewTime();

    const impressions = analytics.pending().filter((e) => e.name === 'TML_event_card_impression');
    expect(impressions.map((e) => [e.elementId, e.relatedEventId])).toEqual([
      ['event_card', 'evt_live'],
      ['event_card', 'evt_1'],
      ['event_card', 'evt_2'],
      ['event_card', 'evt_zrh'],
    ]);
  });

  it('tracks a search submit with the query length and its result count, never the text', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    const { analytics } = await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    const input = screen.getByLabelText('Search events');
    await userEvent.type(input, 'paris');
    await screen.findByText('1 event');
    await fireEvent(input, 'submitEditing');

    expect(nonImpressions(analytics)).toContainEqual([
      'TML_search_submit',
      'search_field',
      null,
      { queryLength: 5, resultCount: 1 },
    ]);
  });

  it('tracks the list view, a status chip, the filter sheet apply and a sort pick', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    const { analytics } = await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.press(screen.getByRole('button', { name: 'Past, 1 event' }));
    await userEvent.press(screen.getByRole('button', { name: 'Filters' }));
    // Sort is no longer part of the filter sheet.
    expect(screen.queryByRole('radio', { name: /Sort by/ })).not.toBeOnTheScreen();
    await userEvent.press(screen.getByRole('checkbox', { name: 'Dinner' }));
    await userEvent.press(screen.getByRole('button', { name: 'Show 1 event' }));
    await pickSort('spotsLeft');
    // Picking the sort that is already on is not a change.
    await pickSort('spotsLeft');

    expect(nonImpressions(analytics)).toEqual([
      ['TML_event_list_view', 'event_list', null, { resultCount: 4 }],
      ['TML_status_chip_click', 'status_chip', null, { status: 'past', selected: true }],
      ['TML_filter_apply', 'filter_sheet_apply', null, { cityIds: [], types: ['dinner'], onlyAvailable: false, resultCount: 1 }],
      ['TML_sort_change', 'sort_menu', null, { sort: 'spotsLeft' }],
    ]);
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

  it('search ignores accents: "zurich" finds Zürich, and the result line follows', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    expect(await screen.findByText('4 events')).toBeOnTheScreen();

    await userEvent.type(screen.getByLabelText('Search events'), 'zurich');

    expect(await screen.findByText('1 event')).toBeOnTheScreen();
    expect(await cardLabels()).toEqual(['Event, Tue 5 Jan at 19:00, Kreis 4, Zürich, 5 spots left']);

    await userEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(await screen.findByText('4 events')).toBeOnTheScreen();
  });

  it('status chips filter the list, and their counts follow the search but not the status filter', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    // Default: Upcoming + Live selected. Counts cover every status.
    expect(screen.getByRole('button', { name: 'All, 5 events' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Upcoming, 3 events' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Live, 1 event' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Past, 1 event' })).not.toBeSelected();

    await userEvent.press(screen.getByRole('button', { name: 'Live, 1 event' }));
    expect(await screen.findByText('3 events')).toBeOnTheScreen();
    expect(screen.queryByText('Soho · London')).not.toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: 'All, 5 events' }));
    expect(await screen.findByText('5 events')).toBeOnTheScreen();
    expect(screen.getByText('Marais · Paris')).toBeOnTheScreen();

    await userEvent.type(screen.getByLabelText('Search events'), 'paris');
    expect(await screen.findByRole('button', { name: 'All, 2 events' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Upcoming, 1 event' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Live, 0 events' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Past, 1 event' })).toBeOnTheScreen();
    expect(screen.getByText('2 events')).toBeOnTheScreen();
  });

  it('city picker: lists every city with counts; Done narrows the list and shows the choice', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.press(screen.getByRole('button', { name: 'City: All cities. Change city' }));
    // Counts follow the current view (upcoming + live): Paris has 2 events but only 1 in view.
    expect(screen.getByRole('radio', { name: 'All cities, 4 events' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Paris, France, 1 event' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Zürich, Switzerland, 1 event' })).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('checkbox', { name: /^Madrid,/ }));
    await userEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(await screen.findByText('1 event in Madrid')).toBeOnTheScreen();
    expect(await cardLabels()).toEqual([
      'Run, Thu 31 Dec at 09:00, Malasaña, Madrid, Availability unknown · 20 seats',
    ]);
    expect(screen.getByRole('button', { name: 'City: Madrid. Change city' })).toBeOnTheScreen();
    // City has its own button, so the Filters badge does not count it.
    expect(screen.getByRole('button', { name: 'Filters' })).toBeOnTheScreen();
  });

  it('city picker: Cancel discards the selection', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.press(screen.getByRole('button', { name: 'City: All cities. Change city' }));
    await userEvent.press(screen.getByRole('checkbox', { name: /^Madrid,/ }));
    await userEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('4 events')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'City: All cities. Change city' })).toBeOnTheScreen();
  });

  it('a type filter shows on the Filters badge', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.press(screen.getByRole('checkbox', { name: 'Dinner' }));
    await userEvent.press(screen.getByRole('button', { name: 'Show 1 event' }));

    expect(await screen.findByText('1 event')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Filters, 1 active' })).toBeOnTheScreen();
  });

  it('closing the filter sheet without applying discards the draft', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.press(screen.getByRole('checkbox', { name: 'Run' }));
    expect(screen.getByRole('button', { name: 'Show 1 event' })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: 'Close filters' }));

    expect(screen.getByText('4 events')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Filters' })).toBeOnTheScreen();
  });

  it('sorting by most spots reorders the list (unknown availability last)', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    expect(screen.getByTestId('sort_menu')).toHaveProp('selection', 'date');
    await pickSort('spotsLeft');

    // Applies straight from the menu: no sheet, no confirm button.
    expect(screen.getByTestId('sort_menu')).toHaveProp('selection', 'spotsLeft');
    // Most spots first, unknown availability last.
    expect((await cardLabels()).map((label) => label.split(', ').at(-1))).toEqual([
      '5 spots left', // Zürich
      '2 spots left', // Paris
      'Full', // London
      'Availability unknown · 20 seats', // Madrid
    ]);
  });

  it('no results: says why, and clear filters restores the list', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    // Run in Madrid has unknown availability, so "only with spots left" excludes it.
    await userEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.press(screen.getByRole('checkbox', { name: 'Run' }));
    // RN's host Switch reports changes through onChange with the new value.
    await act(async () =>
      fireEvent(screen.getByRole('switch', { name: 'Only with spots left' }), 'change', { nativeEvent: { value: true } }),
    );
    await userEvent.press(screen.getByRole('button', { name: 'Show 0 events' }));

    expect(await screen.findByText('No matches')).toBeOnTheScreen();
    expect(screen.getByText('Nothing here with 2 filters on. Try fewer filters.')).toBeOnTheScreen();
    // The controls stay visible so the user can change them.
    expect(screen.getByRole('button', { name: 'Filters, 2 active' })).toBeOnTheScreen();

    await userEvent.press(screen.getByRole('button', { name: 'Clear filters' }));

    expect(await screen.findByText('4 events')).toBeOnTheScreen();
    expect(screen.queryByText('No matches')).not.toBeOnTheScreen();
    expect(within(screen.getByRole('button', { name: 'Filters' })).getByText('Filters')).toBeOnTheScreen();
  });

  it('a search with no match offers to clear the search', async () => {
    fetchMock.mockResolvedValueOnce(mockFetchResponse(payload));
    await renderWithClient(<EventsScreen />);
    await screen.findByText('4 events');

    await userEvent.type(screen.getByLabelText('Search events'), 'sushi');

    expect(await screen.findByText('Nothing for “sushi”. Try another word.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeOnTheScreen();

    await userEvent.press(screen.getAllByRole('button', { name: 'Clear search' }).at(-1)!);
    expect(await screen.findByText('4 events')).toBeOnTheScreen();
  });
});

/**
 * The iOS sort menu is a native SwiftUI Picker (@expo/ui): Jest cannot open it, so this sends the
 * native selection event the system menu would send.
 */
async function pickSort(sort: string) {
  await act(async () => {
    fireEvent(screen.getByTestId('sort_menu'), 'selectionChange', { nativeEvent: { selection: sort } });
  });
}
