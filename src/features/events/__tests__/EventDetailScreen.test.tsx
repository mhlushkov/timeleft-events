import { act, userEvent } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Share, StyleSheet } from 'react-native';

import * as RootLayout from '@/app/_layout';
import EventRoute from '@/app/event/[id]';
import SimilarRoute from '@/app/similar';
import IndexRoute from '@/app/index';
import { mockFetchResponse } from '@/test-utils/render';

import { Colors } from '@/constants/Colors';
import { analytics } from '@/lib/analytics';

/** What the app's analytics client has queued: [name, elementId, relatedEventId, props]. */
const tracked = () => analytics.pending().map((e) => [e.name, e.elementId, e.relatedEventId, e.props]);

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
  {
    // Upcoming and full.
    id: 'evt_4',
    type: 'brunch',
    date: '2026-12-14T08:00:00Z',
    zone: { id: 10, name: 'Malasaña', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: 12,
    capacity: 12,
    status: 'upcoming',
  },
  {
    // Alternatives to the full brunch evt_4: same type and city, upcoming, not full.
    id: 'evt_6',
    type: 'brunch',
    date: '2026-12-20T10:00:00Z',
    zone: { id: 11, name: 'Chamberí', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: 2,
    capacity: 8,
    status: 'upcoming',
  },
  {
    id: 'evt_7',
    type: 'brunch',
    date: '2026-12-16T10:00:00Z',
    zone: { id: 12, name: 'La Latina', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: null,
    capacity: 10,
    status: 'upcoming',
  },
  {
    // Full too: not an alternative.
    id: 'evt_8',
    type: 'brunch',
    date: '2026-12-15T10:00:00Z',
    zone: { id: 12, name: 'La Latina', city: { id: 4, name: 'Madrid', country: { id: 2, name: 'Spain' } } },
    booked: 6,
    capacity: 6,
    status: 'upcoming',
  },
  {
    // Full, with nothing similar in London (the other drink there is cancelled).
    id: 'evt_9',
    type: 'drink',
    date: '2026-12-18T19:00:00Z',
    zone: { id: 3, name: 'Soho', city: { id: 11, name: 'London', country: { id: 3, name: 'UK' } } },
    booked: 8,
    capacity: 8,
    status: 'upcoming',
  },
  {
    // Finished yesterday.
    id: 'evt_5',
    type: 'dinner',
    date: '2026-12-08T19:00:00Z',
    zone: { id: 1, name: '11th', city: { id: 1, name: 'Paris', country: { id: 1, name: 'France' } } },
    booked: 5,
    capacity: 6,
    status: 'upcoming',
  },
];

// createURL needs the Expo manifest, which jest does not have. Stub only it. Jest is not Expo Go, so
// createAppURL takes the build path (custom scheme); the Expo Go branch is covered in src/lib.
jest.mock('expo-linking', () => ({
  ...jest.requireActual<typeof import('expo-linking')>('expo-linking'),
  createURL: jest.fn((path: string) => `timeleftevents://${path}`),
}));

const routes = { _layout: RootLayout, index: IndexRoute, 'event/[id]': EventRoute, similar: SimilarRoute };

const fetchMock = jest.fn<Promise<Response>, Parameters<typeof fetch>>();

beforeEach(async () => {
  // The app client is a module singleton: start each test with an empty queue.
  await analytics.flush();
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
    // The list anchored underneath tracks its own view and impressions; the detail counts as a link.
    expect(tracked().filter(([name]) => name === 'TML_event_detail_view')).toEqual([
      ['TML_event_detail_view', 'event_detail', 'evt_1', { source: 'deep_link' }],
    ]);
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
    // Live comes first in the list: position 0.
    expect(tracked()).toEqual(
      expect.arrayContaining([
        ['TML_event_card_click', 'event_card', 'evt_2', { position: 0 }],
        ['TML_event_detail_view', 'event_detail', 'evt_2', { source: 'list' }],
      ]),
    );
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

  describe('share', () => {
    const shareSpy = () =>
      jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });

    it('spots left: share is the main action, with a neutral message and the deep link', async () => {
      const share = shareSpy();
      await renderRouter(routes, { initialUrl: '/event/evt_1' });

      const button = await screen.findByRole('button', { name: 'Share Dinner in Paris' });
      expect(button).toHaveStyle({ backgroundColor: Colors.light.accent });
      await userEvent.press(button);

      expect(share).toHaveBeenCalledTimes(1);
      expect(tracked()).toContainEqual(['TML_event_share_click', 'share_button', 'evt_1', {}]);
      const [content] = share.mock.calls[0]!;
      expect(Linking.createURL).toHaveBeenCalledWith('event/evt_1');
      expect(content).toMatchObject({ title: 'Dinner in Paris' });
      // Same 24-hour app locale and city time as the screen; no "join me" (we don't know they booked).
      expect('message' in content && content.message).toBe(
        ['Dinner in Paris, Wed 30 Dec 20:00 (Paris time)', 'timeleftevents://event/evt_1'].join('\n'),
      );
    });

    it('full: share stays but is secondary, and the message says it is full', async () => {
      const share = shareSpy();
      await renderRouter(routes, { initialUrl: '/event/evt_4' });

      const button = await screen.findByRole('button', { name: 'Share Brunch in Madrid' });
      expect(button).toHaveStyle({ backgroundColor: Colors.light.surfaceAlt });
      await userEvent.press(button);

      const [content] = share.mock.calls[0]!;
      expect('message' in content && content.message).toBe(
        [
          'Brunch in Madrid on Mon 14 Dec 09:00 (Madrid time) is full, but more Timeleft events are coming up.',
          'timeleftevents://event/evt_4',
        ].join('\n'),
      );
    });

    it.each([
      ['past', 'evt_5', 'This event has already happened'],
      ['cancelled', 'evt_3', 'This event was cancelled'],
    ])('%s: no share button', async (_, id, banner) => {
      await renderRouter(routes, { initialUrl: `/event/${id}` });

      expect(await screen.findByText(banner)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: /^Share / })).not.toBeOnTheScreen();
      expect(screen.queryByText('Share event')).not.toBeOnTheScreen();
    });
  });

  describe('full event suggests others', () => {
    const cardOrder = async () => {
      const cards = await screen.findAllByRole('button', { name: /^Brunch,/ });
      const top = (card: (typeof cards)[number]) => Number(StyleSheet.flatten(card.parent?.props.style)?.top ?? 0);
      return [...cards].sort((a, b) => top(a) - top(b)).map((card) => String(card.props.accessibilityLabel));
    };

    it('shows the count and the next one, and opens the list of alternatives', async () => {
      await renderRouter(routes, { initialUrl: '/event/evt_4' });

      expect(await screen.findByText('This one is full')).toBeOnTheScreen();
      // evt_6 and evt_7; evt_8 is full too. 10:00 UTC = 11:00 in Madrid.
      expect(screen.getByText('2 other brunches in Madrid')).toBeOnTheScreen();
      expect(screen.getByText('Next: Wed 16 Dec at 11:00')).toBeOnTheScreen();
      expect(tracked()).toContainEqual([
        'TML_full_event_suggestion_impression',
        'full_event_suggestion',
        'evt_4',
        { similarCount: 2 },
      ]);

      await userEvent.press(screen.getByRole('button', { name: /^This one is full\./ }));

      expect(screen).toHavePathname('/similar');
      expect(screen).toHaveSearchParams({ type: 'brunch', cityId: '4', exclude: 'evt_4' });
      expect(await screen.findByText('2 brunches · soonest first')).toBeOnTheScreen();
      expect(await cardOrder()).toEqual([
        'Brunch, Wed 16 Dec at 11:00, La Latina, Madrid, Availability unknown · 10 seats',
        'Brunch, Sun 20 Dec at 11:00, Chamberí, Madrid, 6 spots left',
      ]);
      // Seen → tapped → landed: the funnel, all tied to the full event.
      const funnel = tracked().filter(([name]) => /^TML_(full_event_suggestion|similar_list)_/.test(String(name)));
      expect(funnel).toEqual([
        ['TML_full_event_suggestion_impression', 'full_event_suggestion', 'evt_4', { similarCount: 2 }],
        ['TML_full_event_suggestion_click', 'full_event_suggestion', 'evt_4', { similarCount: 2 }],
        ['TML_similar_list_view', 'similar_list', 'evt_4', { resultCount: 2 }],
      ]);
    });

    it('a card in the list opens that event', async () => {
      await renderRouter(routes, { initialUrl: '/similar?type=brunch&cityId=4&exclude=evt_4' });

      await userEvent.press(await screen.findByRole('button', { name: /Chamberí, Madrid/ }));

      expect(screen).toHavePathname('/event/evt_6');
      expect(await screen.findByText('Sunday, 20 December')).toBeOnTheScreen();
      expect(tracked()).toEqual(
        expect.arrayContaining([
          ['TML_event_card_click', 'similar_event_card', 'evt_6', { position: 1 }],
          ['TML_event_detail_view', 'event_detail', 'evt_6', { source: 'similar' }],
        ]),
      );
    });

    it('a full event with no alternatives just offers share', async () => {
      await renderRouter(routes, { initialUrl: '/event/evt_9' });

      expect(await screen.findByRole('button', { name: 'Share Drinks in London' })).toBeOnTheScreen();
      expect(screen.queryByText('This one is full')).not.toBeOnTheScreen();
    });

    it('a link with a capitalised type still finds the alternatives', async () => {
      await renderRouter(routes, { initialUrl: '/similar?type=%20Brunch%20&cityId=4&exclude=evt_4' });

      expect(await screen.findByText('2 brunches · soonest first')).toBeOnTheScreen();
    });

    it.each([
      ['no city id', '/similar?type=brunch'],
      ['a non-numeric city id', '/similar?type=brunch&cityId=madrid'],
      ['no type', '/similar?cityId=4'],
    ])('a link with %s says it is not available, with a way back', async (_, url) => {
      await renderRouter(routes, { initialUrl: url });

      expect(await screen.findByText('This list isn’t available')).toBeOnTheScreen();
      expect(screen.queryByText(/No other/)).not.toBeOnTheScreen();
      await userEvent.press(screen.getByRole('button', { name: 'Browse events' }));
      expect(screen).toHavePathname('/');
    });

    it('the alternatives list says so when there are none', async () => {
      await renderRouter(routes, { initialUrl: '/similar?type=drink&cityId=11&exclude=evt_9' });

      expect(await screen.findByText('No other drinks in London yet')).toBeOnTheScreen();
      expect(screen.getByText('0 drinks · soonest first')).toBeOnTheScreen();
    });
  });
});
