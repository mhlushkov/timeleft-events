import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { Layout, Space, Type } from '@/constants/Colors';

import { EventsPayloadError } from '../api/fetchEvents';
import { EventCard } from '../components/EventCard';
import { StateView } from '../components/StateView';
import { TYPE_META, toTypeKey } from '../components/typeMeta';
import { useEvents } from '../hooks/useEvents';
import { useNow } from '../hooks/useNow';
import { findSimilarEvents, getStatus } from '../logic';
import type { DiningEvent, EventStatus } from '../types';

interface Row {
  event: DiningEvent;
  status: EventStatus;
}

const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });
const renderItem: ListRenderItem<Row> = ({ item }) => (
  <EventCard event={item.event} status={item.status} onPress={openEvent} />
);
const keyExtractor = (item: Row) => item.event.id;
const Separator = () => <View style={styles.separator} />;

/**
 * Same type, same city, still upcoming and not full: where a full event sends people.
 * Params come from the URL, so `/similar?type=dinner&cityId=4` also works as a link.
 */
export default function SimilarEventsScreen() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const params = useLocalSearchParams<{ type?: string; cityId?: string; exclude?: string }>();
  const type = params.type ?? '';
  const cityId = Number(params.cityId);
  const { data, error, isPending, isError, refetch } = useEvents();

  const typeKey = toTypeKey(type);
  const meta = TYPE_META[typeKey];
  const typeColor = useTypeColors()[typeKey];
  const cityName = data?.find((e) => e.city.id === cityId)?.city.name;

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    return findSimilarEvents(data, { type, cityId, excludeId: params.exclude }, now).map((event) => ({
      event,
      status: getStatus(event, now),
    }));
  }, [data, type, cityId, params.exclude, now]);

  const title = cityName ? `${meta.plural} in ${cityName}` : meta.plural;
  const screenOptions = <Stack.Screen options={{ title }} />;

  if (isPending) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        {screenOptions}
        <StateView title="Loading events…">
          <ActivityIndicator accessibilityLabel="Loading events" color={c.textMuted} />
        </StateView>
      </View>
    );
  }

  if (isError && !data) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        {screenOptions}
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

  const plural = meta.plural.toLowerCase();
  const countLine = `${rows.length} ${rows.length === 1 ? meta.label.toLowerCase() : plural} · soonest first`;

  return (
    <>
      {screenOptions}
      <FlashList
        data={rows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ItemSeparatorComponent={Separator}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.background }}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + Space.xl }]}
        ListEmptyComponentStyle={styles.fill}
        ListHeaderComponent={
          <View>
            {/* What this list is, not controls: the criteria come from the full event. */}
            <View style={styles.tags}>
              <View style={[styles.tag, { backgroundColor: typeColor.tile }]}>
                <Icon name={meta.symbol} fallback={meta.fallback} size={16} color={typeColor.fg} />
                <Text style={[Type.chip, styles.bold, { color: typeColor.fg }]}>{meta.label}</Text>
              </View>
              {cityName && (
                <View style={[styles.tag, { backgroundColor: c.surfaceAlt }]}>
                  <Icon name="mappin" fallback="📍" size={16} color={c.accent} />
                  <Text style={[Type.chip, styles.bold, { color: c.text }]}>{cityName}</Text>
                </View>
              )}
              <View style={[styles.tag, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[Type.chip, styles.bold, { color: c.text }]}>Spots left</Text>
              </View>
            </View>
            <Text style={[Type.footnote, styles.countLine, { color: c.textMuted }]}>{countLine}</Text>
          </View>
        }
        ListEmptyComponent={
          <StateView
            icon={{ name: meta.symbol, fallback: meta.fallback, color: typeColor.fg, background: typeColor.tile }}
            title={cityName ? `No other ${plural} in ${cityName} yet` : `No other ${plural} yet`}
            body="New events are added all the time. Have a look at the rest of the list."
            action={{ label: 'Browse events', onPress: () => router.dismissTo('/') }}
          />
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bold: { fontWeight: '600' },
  listContent: { flexGrow: 1, paddingHorizontal: Space.md, paddingTop: Space.xs },
  separator: { height: Layout.cardGap },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs },
  tag: { height: 36, borderRadius: 18, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  countLine: { paddingTop: Space.md, paddingBottom: Space.sm },
});
