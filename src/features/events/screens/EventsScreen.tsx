import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Layout, Radius, Space, Type } from '@/constants/Colors';

import { EventsPayloadError } from '../api/fetchEvents';
import { EventCard } from '../components/EventCard';
import { StateView } from '../components/StateView';
import { useEvents } from '../hooks/useEvents';
import { useNow } from '../hooks/useNow';
import { applyQuery, getStatus, sortEvents } from '../logic';
import { DEFAULT_QUERY, type DiningEvent, type EventStatus } from '../types';

interface Row {
  event: DiningEvent;
  status: EventStatus;
}

const renderItem: ListRenderItem<Row> = ({ item }) => <EventCard event={item.event} status={item.status} />;
const keyExtractor = (item: Row) => item.event.id;
const getItemType = (item: Row) => item.status;
const Separator = () => <View style={styles.separator} />;

export default function EventsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const { data, error, isPending, isError, refetch } = useEvents();
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  // Default view: upcoming + live, soonest first, all cities. Status is computed once per row
  // here so cards stay memoised and FlashList can recycle by status.
  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const visible = sortEvents(applyQuery(data, DEFAULT_QUERY, now), DEFAULT_QUERY.sort, now);
    return visible.map((event) => ({ event, status: getStatus(event, now) }));
  }, [data, now]);

  // Only a user pull shows the spinner; background refetches stay silent.
  const onRefresh = useCallback(async () => {
    setIsPullRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  }, [refetch]);

  if (isPending) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <StateView title="Loading events…">
          <ActivityIndicator accessibilityLabel="Loading events" color={c.textMuted} />
        </StateView>
      </View>
    );
  }

  if (isError && !data) {
    // Retry needs no busy state: with no data yet, TanStack resets the query to 'pending' on refetch,
    // so the loader above shows while it runs.
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <StateView
          icon={{ name: 'wifi.slash', fallback: '⚠️', color: c.cancelled, background: c.cancelledSoft }}
          title="Couldn’t load events"
          body={
            error instanceof EventsPayloadError
              ? 'Something went wrong on our side. Please try again later.'
              : 'Check your connection and try again.'
          }
          action={{ label: 'Retry', accessibilityLabel: 'Retry loading events', onPress: () => refetch() }}
        />
      </View>
    );
  }

  // On iOS 26 the native navigation bar is see-through glass and content extends under it.
  // "automatic" lets iOS inset both the content and the refresh spinner below it.
  return (
    <FlashList
      data={rows}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      getItemType={getItemType}
      ItemSeparatorComponent={Separator}
      refreshing={isPullRefreshing}
      onRefresh={onRefresh}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + Space.xl }]}
      ListEmptyComponentStyle={styles.fill}
      ListHeaderComponent={isError ? <StaleBanner onRetry={() => refetch()} /> : null}
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={
        <StateView
          icon={{ name: 'calendar', fallback: '📅', color: c.textMuted, background: c.surfaceAlt }}
          title="No events yet"
          body="New events will appear here. Pull down to check again."
        />
      }
    />
  );
}

/** A refresh failed while cached events are on screen (docs/design.md §2.6). */
function StaleBanner({ onRetry }: { onRetry: () => void }) {
  const c = useThemeColors();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: c.warnSoft }]}>
      <Icon name="arrow.clockwise" fallback="↻" size={16} color={c.warnText} />
      <Text style={[Type.footnote, styles.fill, { color: c.warnText }]}>Couldn’t refresh. Showing last data.</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry refreshing events"
        hitSlop={Layout.hitSlop}
        onPress={onRetry}
        style={styles.bannerButton}>
        <Text style={[Type.footnote, styles.bannerButtonText, { color: c.warnText }]}>Retry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  listContent: { flexGrow: 1, paddingHorizontal: Space.md },
  header: { marginHorizontal: -Space.md, paddingBottom: Space.xs },
  separator: { height: Layout.cardGap },
  banner: {
    height: 40,
    borderRadius: Radius.md,
    marginHorizontal: Space.md,
    marginTop: Space.sm,
    paddingLeft: Space.sm,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerButton: { height: 36, paddingHorizontal: Space.xs, justifyContent: 'center' },
  bannerButtonText: { fontWeight: '700', textDecorationLine: 'underline' },
});
