import * as Linking from 'expo-linking';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrackedPressable, useTrackOnce } from '@/analytics/react';
import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { buttonStyles, Radius, Space, Type, type ThemeColors } from '@/constants/Colors';
import { APP_LOCALE } from '@/constants/Locale';

import { EventsPayloadError } from '../api/fetchEvents';
import { capacityView, type CapacityView } from '../components/capacityView';
import { FullEventSuggestion } from '../components/FullEventSuggestion';
import { StateView } from '../components/StateView';
import { TYPE_META, toTypeKey } from '../components/typeMeta';
import { useEvent } from '../hooks/useEvent';
import { useEvents } from '../hooks/useEvents';
import { useNow } from '../hooks/useNow';
import {
  buildEventShare,
  findSimilarEvents,
  formatLongDate,
  formatRelativeDay,
  formatTime,
  getEventPath,
  getShareMode,
  getStatus,
  type ShareMode,
} from '../logic';
import type { DiningEvent, EventStatus } from '../types';

/** Up to this capacity the card draws one dot per seat; above it, a bar. */
const MAX_SEAT_DOTS = 12;

export default function EventDetailScreen() {
  const c = useThemeColors();
  const { id, source } = useLocalSearchParams<{ id: string; source?: string }>();
  const { data: event, error, isPending, isError, refetch } = useEvent(id);

  if (isPending) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <Stack.Screen options={{ title: 'Event' }} />
        <StateView title="Loading event…">
          <ActivityIndicator accessibilityLabel="Loading event" color={c.textMuted} />
        </StateView>
      </View>
    );
  }

  if (isError && event === undefined) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <Stack.Screen options={{ title: 'Event' }} />
        <StateView
          icon={{ name: 'wifi.slash', fallback: '⚠️', color: c.cancelled, background: c.cancelledSoft }}
          title="Couldn’t load this event"
          body={
            error instanceof EventsPayloadError
              ? 'Something went wrong on our side. Please try again later.'
              : 'Check your connection and try again.'
          }
          action={{
            label: 'Retry',
            accessibilityLabel: 'Retry loading the event',
            onPress: () => refetch(),
            analytics: { name: 'TML_retry_click', elementId: 'error_retry', relatedEventId: id, props: { screen: 'detail' } },
          }}
        />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <Stack.Screen options={{ title: 'Event' }} />
        <StateView
          icon={{ name: 'link', fallback: '🔗', color: c.textMuted, background: c.surfaceAlt }}
          title="This event isn’t available"
          body="The link may be out of date, or the event was removed."
          action={{ label: 'Browse events', onPress: goBackToList }}
        />
      </View>
    );
  }

  return <EventDetail event={event} source={source === 'list' || source === 'similar' ? source : 'deep_link'} />;
}

function EventDetail({ event, source }: { event: DiningEvent; source: 'list' | 'similar' | 'deep_link' }) {
  const c = useThemeColors();
  useTrackOnce(
    { name: 'TML_event_detail_view', elementId: 'event_detail', relatedEventId: event.id, props: { source } },
    event.id,
  );
  const insets = useSafeAreaInsets();
  // Same per-minute clock as the list: an open screen moves upcoming → live → past by itself.
  const now = useNow();
  const status = getStatus(event, now);
  const shareMode = getShareMode(event, now);
  // Same cache as the list (no extra request). Only a full event suggests others.
  const { data: events } = useEvents();
  const similar = useMemo(
    () =>
      shareMode === 'full' && events
        ? findSimilarEvents(events, { type: event.type, cityId: event.city.id, excludeId: event.id }, now)
        : [],
    [shareMode, events, event, now],
  );
  const showSimilar = useCallback(
    () =>
      router.push({
        pathname: '/similar',
        params: { type: event.type, cityId: String(event.city.id), exclude: event.id },
      }),
    [event],
  );
  // The action bar floats over the scroll view; its measured height keeps the last card clear of it.
  const [actionBarHeight, setActionBarHeight] = useState(0);
  const typeKey = toTypeKey(event.type);
  const meta = TYPE_META[typeKey];
  const typeColor = useTypeColors()[typeKey];
  const zone = event.city.timeZone;

  const time = formatTime(event.startsAt, zone, APP_LOCALE);
  const deviceTime = formatTime(event.startsAt, null, APP_LOCALE);
  const relative = formatRelativeDay(event.startsAt, now, zone);
  // Only worth saying when the device clock reads differently from the city's.
  const relativeLine = zone !== null && deviceTime !== time ? `${relative} · ${deviceTime} your time` : relative;

  const onShare = useCallback(async () => {
    if (!shareMode) return;
    // createURL gives `exp://…/--/event/<id>` in Expo Go and `timeleftevents://event/<id>` in a build.
    const { title, message } = buildEventShare(event, shareMode, Linking.createURL(getEventPath(event.id)), APP_LOCALE);
    try {
      await Share.share({ title, message }, { dialogTitle: 'Share event', subject: title });
    } catch {
      // The share sheet failed to open. Nothing to recover; the user can try again.
    }
  }, [event, shareMode]);

  return (
    <View style={[styles.fill, { backgroundColor: c.background }]}>
      <Stack.Screen options={{ title: meta.label }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (shareMode ? actionBarHeight : insets.bottom) + Space.md },
        ]}>
        <StatusBanner status={status} startTime={time} />

        <View style={styles.hero}>
          <View style={styles.typeRow}>
            <View style={[styles.typeTile, { backgroundColor: typeColor.tile }]}>
              <Icon name={meta.symbol} fallback={meta.fallback} size={20} color={typeColor.fg} />
            </View>
            <Text accessibilityRole="header" style={[Type.headline, { color: typeColor.fg }]}>
              {meta.label}
            </Text>
          </View>
          <Text style={[Type.title2, { color: c.text }]}>{formatLongDate(event.startsAt, zone, APP_LOCALE)}</Text>
          <View style={styles.timeRow}>
            <Text style={[Type.display, { color: c.text }, status === 'cancelled' && styles.strike]}>{time}</Text>
            <Text style={[Type.headline, styles.regular, { color: c.textMuted }]}>
              {zone !== null ? `${event.city.name} time` : 'your time'}
            </Text>
          </View>
          <Text style={[Type.subhead, { color: c.textMuted }]}>{relativeLine}</Text>
        </View>

        <View style={[styles.card, styles.locationCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.pinCircle, { backgroundColor: c.surfaceAlt }]}>
            <Icon name="mappin.and.ellipse" fallback="📍" size={20} color={c.text} />
          </View>
          <View style={styles.fill}>
            <Text style={[Type.headline, { color: c.text }]}>{event.zone.name}</Text>
            <Text style={[Type.subhead, { color: c.textMuted }]}>
              {event.city.name}, {event.city.country}
            </Text>
          </View>
        </View>

        {status !== 'cancelled' && <CapacityCard event={event} view={capacityView(c, status, event)} status={status} />}
      </ScrollView>

      {/* Past and cancelled: nothing a friend could join, so no share. */}
      {shareMode && (
        <View
          onLayout={(e) => setActionBarHeight(e.nativeEvent.layout.height)}
          style={[
            styles.actionBar,
            { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: insets.bottom + Space.sm },
          ]}>
          <FullEventSuggestion event={event} similar={similar} onPress={showSimilar} />
          {/* Future "Book": becomes the full-width accent button; Share moves to a 52×52 square on its left. */}
          <ShareButton
            eventId={event.id}
            mode={shareMode}
            accessibilityLabel={`Share ${meta.label} in ${event.city.name}`}
            onPress={onShare}
          />
        </View>
      )}
    </View>
  );
}

/**
 * Accent (main action) when there are spots to share; neutral secondary style when the event is full,
 * so sharing a full event doesn't look like the thing to do.
 */
function ShareButton({
  eventId,
  mode,
  accessibilityLabel,
  onPress,
}: {
  eventId: string;
  mode: ShareMode;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const c = useThemeColors();
  const primary = mode === 'invite';
  const fg = primary ? c.onAccent : c.text;
  return (
    <TrackedPressable
      analytics={{ name: 'TML_event_share_click', elementId: 'share_button', relatedEventId: eventId }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        buttonStyles.primary,
        primary
          ? { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 }
          : { backgroundColor: pressed ? c.pressed : c.surfaceAlt },
      ]}>
      <Icon name="square.and.arrow.up" fallback="↗" size={20} color={fg} />
      <Text style={[Type.headline, { color: fg }]}>Share event</Text>
    </TrackedPressable>
  );
}

/** Only when not upcoming (docs/design.md §7.1). Status in words, colour backs it up. */
function StatusBanner({ status, startTime }: { status: EventStatus; startTime: string }) {
  const c = useThemeColors();
  if (status === 'upcoming') return null;

  const { bg, fg, label } = bannerStyle(c, status, startTime);
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: bg }]}>
      {status === 'live' && (
        // 4pt halo: the live colour at ~22% alpha (8-digit hex).
        <View style={[styles.liveHalo, { backgroundColor: `${fg}38` }]}>
          <View style={[styles.liveDot, { backgroundColor: fg }]} />
        </View>
      )}
      <Text style={[Type.subhead, styles.bold, styles.fill, { color: fg }]}>{label}</Text>
    </View>
  );
}

function bannerStyle(c: ThemeColors, status: Exclude<EventStatus, 'upcoming'>, startTime: string) {
  switch (status) {
    case 'live':
      return { bg: c.liveSoft, fg: c.live, label: `Happening now · started at ${startTime}` };
    case 'past':
      return { bg: c.pastSoft, fg: c.past, label: 'This event has already happened' };
    case 'cancelled':
      return { bg: c.cancelledSoft, fg: c.cancelled, label: 'This event was cancelled' };
  }
}

function CapacityCard({ event, view, status }: { event: DiningEvent; view: CapacityView; status: EventStatus }) {
  const c = useThemeColors();
  const { booked, capacity } = event;
  const known = booked !== null;
  const headline = !known ? `${capacity} seats` : status === 'past' ? `${booked} of ${capacity} joined` : `${booked} of ${capacity} booked`;
  // Past: the headline already says how many joined.
  const label = status === 'past' ? (known ? 'Finished' : view.label) : view.label;

  return (
    <View style={[styles.card, styles.capacityCard, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.capacityHeader}>
        <Text style={[Type.headline, Type.tabular, { color: c.text }]}>{headline}</Text>
        <Text style={[Type.subhead, styles.shrink, { color: view.color, fontWeight: view.weight }]}>{label}</Text>
      </View>
      {known &&
        (capacity <= MAX_SEAT_DOTS ? (
          <View
            accessible
            accessibilityLabel={`${booked} of ${capacity} seats booked`}
            style={styles.seats}>
            {Array.from({ length: capacity }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.seat,
                  i < booked
                    ? { backgroundColor: view.fill, borderColor: view.fill }
                    : [styles.freeSeat, { borderColor: c.barNeutral }],
                ]}
              />
            ))}
          </View>
        ) : (
          <View style={[styles.track, { backgroundColor: c.track }]}>
            <View style={[styles.trackFill, { backgroundColor: view.fill, width: `${view.ratio * 100}%` }]} />
          </View>
        ))}
    </View>
  );
}

/** A cold deep link has the list anchored underneath (see `unstable_settings` in the root layout). */
function goBackToList() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1, textAlign: 'right' },
  bold: { fontWeight: '600' },
  regular: { fontWeight: '500' },
  strike: { textDecorationLine: 'line-through' },
  content: { paddingHorizontal: Space.md, paddingTop: Space.md, gap: Space.sm },
  banner: {
    paddingVertical: Space.sm,
    paddingHorizontal: 14,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveHalo: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  hero: { paddingHorizontal: 4, gap: 4, marginVertical: Space.xs },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Space.sm },
  typeTile: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'baseline', gap: Space.xs },
  card: { borderWidth: 1, borderRadius: Radius.card, padding: Space.md },
  locationCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pinCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  capacityCard: { gap: 14 },
  capacityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: Space.sm },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs },
  seat: { width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  freeSeat: { borderStyle: 'dashed' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 4 },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: Space.sm,
    paddingHorizontal: Space.md,
    paddingTop: Space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
