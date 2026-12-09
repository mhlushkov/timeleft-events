import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { Text, useThemeColors, View } from '@/components/Themed';

import { EventsPayloadError } from '../api/fetchEvents';
import { EventCard } from '../components/EventCard';
import { useEvents } from '../hooks/useEvents';
import type { DiningEvent } from '../types';

const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });
const renderItem: ListRenderItem<DiningEvent> = ({ item }) => <EventCard event={item} onPress={openEvent} />;
const keyExtractor = (item: DiningEvent) => item.id;

export default function EventsScreen() {
  const colors = useThemeColors();
  const { data, error, isPending, isError, refetch } = useEvents();
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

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
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel="Loading events" />
        <Text style={[styles.message, { color: colors.mutedText }]}>Loading events…</Text>
      </View>
    );
  }

  if (isError && !data) {
    // Retry needs no busy state: with no data yet, TanStack resets the query to 'pending' on refetch,
    // so the loader above shows while it runs.
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Couldn’t load events</Text>
        <Text style={[styles.message, { color: colors.mutedText }]}>
          {error instanceof EventsPayloadError
            ? 'Something went wrong on our side. Please try again later.'
            : 'Check your connection and try again.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading events"
          onPress={() => refetch()}
          style={({ pressed }) => [styles.button, { backgroundColor: colors.tint, opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.buttonText, { color: colors.onTint }]}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  // On iOS 26 the native navigation bar is see-through glass and content extends under it (even without
  // headerTransparent). "automatic" lets iOS inset both the content and the refresh spinner below it.
  return (
    <FlashList
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      refreshing={isPullRefreshing}
      onRefresh={onRefresh}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
      ListEmptyComponentStyle={styles.fill}
      ListHeaderComponent={
        isError ? (
          <Text accessibilityRole="alert" style={[styles.banner, { color: colors.danger }]}>
            Couldn’t refresh. Showing the last loaded events.
          </Text>
        ) : null
      }
      ListEmptyComponent={
        <View style={styles.centered}>
          <Text style={styles.title}>No events yet</Text>
          <Text style={[styles.message, { color: colors.mutedText }]}>Pull down to check again.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  message: {
    fontSize: 15,
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    justifyContent: 'center',
  },
  buttonText: {
    fontWeight: '600',
    fontSize: 16,
  },
  banner: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
  },
  listContent: {
    flexGrow: 1,
    paddingVertical: 8,
  },
  fill: {
    flex: 1,
  },
});
