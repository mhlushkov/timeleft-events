import type { ViewToken } from '@shopify/flash-list';
import { act, render, renderHook, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { createAnalyticsClient, createMockTransport, jsonSerializer, type MockTransport } from '../../core';
import { createSequentialIds } from '../../core/__fixtures__/sequentialIds';
import {
  AnalyticsProvider,
  TrackedPressable,
  useImpressionTracking,
  useTrackOnce,
  type ListItemTracking,
} from '..';

const NOW = Date.UTC(2026, 11, 9, 12, 0);

function setup() {
  const transport: MockTransport = createMockTransport({ logger: null });
  const client = createAnalyticsClient({
    transport,
    serializer: jsonSerializer,
    generateId: createSequentialIds(),
    now: () => NOW,
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AnalyticsProvider client={client}>{children}</AnalyticsProvider>
  );
  return { client, transport, wrapper };
}

describe('TrackedPressable', () => {
  it('tracks the click with its ids, then runs onPress', async () => {
    const { client, wrapper } = setup();
    const onPress = jest.fn();
    await render(
      <TrackedPressable
        accessibilityRole="button"
        accessibilityLabel="Share event"
        analytics={{ name: 'TML_event_share_click', elementId: 'share_button', relatedEventId: 'evt_1' }}
        onPress={onPress}>
        <Text>Share</Text>
      </TrackedPressable>,
      { wrapper },
    );

    await userEvent.press(screen.getByRole('button', { name: 'Share event' }));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(client.pending()).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'TML_event_share_click',
        kind: 'click',
        elementId: 'share_button',
        relatedEventId: 'evt_1',
        timestamp: NOW,
        props: {},
      },
    ]);
  });
});

describe('useImpressionTracking', () => {
  const TRACKING: ListItemTracking = { impressionName: 'TML_event_card_impression', elementId: 'event_card' };
  const token = (id: string, index: number): ViewToken<{ id: string }> => ({
    item: { id },
    key: id,
    index,
    isViewable: true,
    timestamp: 0,
  });

  it('fires once per card across repeated viewability callbacks, with its position', async () => {
    const { client, wrapper } = setup();
    const { result } = await renderHook(() => useImpressionTracking(TRACKING, (item: { id: string }) => item.id), {
      wrapper,
    });
    const { onViewableItemsChanged, viewabilityConfig } = result.current;

    onViewableItemsChanged({ viewableItems: [token('evt_1', 0), token('evt_2', 1)], changed: [] });
    // Scrolled a little: evt_2 is still visible, evt_3 came in.
    onViewableItemsChanged({ viewableItems: [token('evt_2', 1), token('evt_3', 2)], changed: [] });
    // Scrolled back up.
    onViewableItemsChanged({ viewableItems: [token('evt_1', 0)], changed: [] });

    expect(viewabilityConfig).toEqual({ itemVisiblePercentThreshold: 50, minimumViewTime: 500 });
    expect(client.pending().map((e) => [e.name, e.elementId, e.relatedEventId, e.props])).toEqual([
      ['TML_event_card_impression', 'event_card', 'evt_1', { position: 0 }],
      ['TML_event_card_impression', 'event_card', 'evt_2', { position: 1 }],
      ['TML_event_card_impression', 'event_card', 'evt_3', { position: 2 }],
    ]);
  });

  it('keeps the same callback across renders (FlashList does not support changing it)', async () => {
    const { wrapper } = setup();
    const { result, rerender } = await renderHook(
      () => useImpressionTracking(TRACKING, (item: { id: string }) => item.id),
      { wrapper },
    );
    const first = result.current.onViewableItemsChanged;
    await rerender({});
    expect(result.current.onViewableItemsChanged).toBe(first);
  });
});

describe('useTrackOnce', () => {
  it('waits while null, tracks once per key', async () => {
    const { client, wrapper } = setup();
    const { rerender } = await renderHook(
      ({ id }: { id: string | null }) =>
        useTrackOnce(
          id === null
            ? null
            : { name: 'TML_event_detail_view', elementId: 'event_detail', relatedEventId: id, props: { source: 'list' } },
          id ?? '',
        ),
      { wrapper, initialProps: { id: null as string | null } },
    );
    expect(client.pending()).toHaveLength(0);

    await rerender({ id: 'evt_1' });
    await rerender({ id: 'evt_1' });
    await rerender({ id: 'evt_2' });

    expect(client.pending().map((e) => e.relatedEventId)).toEqual(['evt_1', 'evt_2']);
  });
});

describe('AnalyticsProvider', () => {
  let appStateListener: ((state: AppStateStatus) => void) | undefined;
  let remove: jest.Mock;

  beforeEach(() => {
    remove = jest.fn();
    jest.useFakeTimers();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener as (state: AppStateStatus) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const share = { name: 'TML_event_share_click', elementId: 'share_button', relatedEventId: null } as const;

  it('sends a batch every 20s while mounted', async () => {
    const { client, transport, wrapper } = setup();
    await render(<Text>app</Text>, { wrapper });

    client.track(share);
    await act(() => jest.advanceTimersByTimeAsync(19_999));
    expect(transport.batches).toHaveLength(0);

    await act(() => jest.advanceTimersByTimeAsync(1));
    expect(transport.batches).toHaveLength(1);
    expect(client.pending()).toHaveLength(0);
  });

  it('flushes when the app goes to the background, not on other changes', async () => {
    const { client, transport, wrapper } = setup();
    await render(<Text>app</Text>, { wrapper });

    client.track(share);
    await act(async () => appStateListener?.('inactive'));
    expect(transport.batches).toHaveLength(0);

    await act(async () => appStateListener?.('background'));
    expect(transport.batches).toHaveLength(1);
  });

  it('stops the timer and the AppState listener on unmount', async () => {
    const { client, transport, wrapper } = setup();
    const { unmount } = await render(<Text>app</Text>, { wrapper });
    await unmount();

    client.track(share);
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    expect(transport.batches).toHaveLength(0);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

/** Type-checked by `tsc`, never executed. */
export function compileTimeOnlyChecks() {
  return [
    // @ts-expect-error analytics is required
    <TrackedPressable key="1" accessibilityRole="button" accessibilityLabel="x" />,
    <TrackedPressable
      key="2"
      accessibilityRole="button"
      accessibilityLabel="x"
      // @ts-expect-error an impression name is not a click
      analytics={{ name: 'TML_event_card_impression', elementId: 'x', relatedEventId: null, props: { position: 0 } }}
    />,
    <TrackedPressable
      key="3"
      accessibilityRole="button"
      accessibilityLabel="x"
      // @ts-expect-error elementId is required
      analytics={{ name: 'TML_event_share_click', relatedEventId: null }}
    />,
    // @ts-expect-error accessibilityLabel is required
    <TrackedPressable
      key="4"
      accessibilityRole="button"
      analytics={{ name: 'TML_event_share_click', elementId: 'x', relatedEventId: null }}
    />,
  ];
}
