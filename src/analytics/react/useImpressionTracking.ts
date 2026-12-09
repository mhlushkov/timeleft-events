import type { FlashListProps, ViewToken } from '@shopify/flash-list';
import { useCallback, useEffect, useRef } from 'react';

import { createImpressionDeduper, type EventPropsOf, type ImpressionEventName } from '../core';
import { useTrack } from './AnalyticsProvider';

/** Impression events a list row can fire: the ones whose only prop is the row position. */
export type ListImpressionName = {
  [N in ImpressionEventName]: EventPropsOf<N> extends { position: number } ? N : never;
}[ImpressionEventName];

/**
 * How a list tracks its rows. One module-level object per list, passed both to the rows (clicks)
 * and to `useImpressionTracking`, so a card's click and impression always share an element id.
 */
export interface ListItemTracking {
  impressionName: ListImpressionName;
  elementId: string;
}

type ViewabilityConfig = NonNullable<FlashListProps<unknown>['viewabilityConfig']>;

/** A card counts as seen when at least half of it stays on screen for 500ms. */
export const IMPRESSION_VIEWABILITY: ViewabilityConfig = { itemVisiblePercentThreshold: 50, minimumViewTime: 500 };

/**
 * FlashList props that fire one impression per item per list session (this hook's lifetime).
 * Spread the result on the list: `<FlashList {...impressions} />`. Both values are stable.
 */
export function useImpressionTracking<T>(tracking: ListItemTracking, getEventId: (item: T) => string) {
  const track = useTrack();
  const deduper = useRef(createImpressionDeduper()).current;
  // Latest values without re-creating the callback: FlashList does not support changing it on the fly.
  const latest = useRef({ tracking, getEventId, track });
  useEffect(() => {
    latest.current = { tracking, getEventId, track };
  });

  const onViewableItemsChanged = useCallback(
    // Every viewable item, not only `changed`: the deduper makes repeats free and nothing is missed.
    ({ viewableItems }: { viewableItems: ViewToken<T>[]; changed: ViewToken<T>[] }) => {
      const { tracking: t, getEventId: idOf, track: send } = latest.current;
      for (const token of viewableItems) {
        const eventId = idOf(token.item);
        if (!deduper.shouldFire(t.impressionName, eventId)) continue;
        send({
          name: t.impressionName,
          elementId: t.elementId,
          relatedEventId: eventId,
          // FlashList always sets the index; -1 would mean "unknown".
          props: { position: token.index ?? -1 },
        });
      }
    },
    [deduper],
  );

  return { onViewableItemsChanged, viewabilityConfig: IMPRESSION_VIEWABILITY };
}
