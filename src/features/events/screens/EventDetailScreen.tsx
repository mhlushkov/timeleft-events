import * as Linking from 'expo-linking';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet } from 'react-native';

import { Text, useThemeColors, View } from '@/components/Themed';

import { EventsPayloadError } from '../api/fetchEvents';
import { useEvent } from '../hooks/useEvent';
import { useNow } from '../hooks/useNow';
import { buildEventShare, formatEventDate, getEventPath, getAvailability, getStatus, type Availability } from '../logic';
import type { DiningEvent, EventStatus } from '../types';

const STATUS_LABELS: Record<EventStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Happening now',
  past: 'Past event',
  cancelled: 'Cancelled',
};

export default function EventDetailScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: event, error, isPending, isError, refetch } = useEvent(id);

  if (isPending) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: 'Event' }} />
        <ActivityIndicator accessibilityLabel="Loading event" />
        <Text style={[styles.message, { color: colors.textMuted }]}>Loading event…</Text>
      </View>
    );
  }

  if (isError && event === undefined) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: 'Event' }} />
        <Text style={styles.title}>Couldn’t load this event</Text>
        <Text style={[styles.message, { color: colors.textMuted }]}>
          {error instanceof EventsPayloadError
            ? 'Something went wrong on our side. Please try again later.'
            : 'Check your connection and try again.'}
        </Text>
        <ActionButton label="Retry" accessibilityLabel="Retry loading the event" onPress={() => refetch()} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: 'Event' }} />
        <Text style={styles.title}>Event not found</Text>
        <Text style={[styles.message, { color: colors.textMuted }]}>
          It may have been removed, or the link is wrong.
        </Text>
        <ActionButton label="Back to events" accessibilityLabel="Back to events" onPress={goBackToList} />
      </View>
    );
  }

  return <EventDetail event={event} />;
}

function EventDetail({ event }: { event: DiningEvent }) {
  const colors = useThemeColors();
  // Same per-minute clock as the list: an open screen moves upcoming → live → past by itself.
  const now = useNow();
  const status = getStatus(event, now);
  const availability = getAvailability(event);
  const type = capitalize(event.type);
  const when = formatEventDate(event.startsAt, event.city.timeZone);
  const zoneNote = event.city.timeZone ? `Local time in ${event.city.name}` : 'Shown in your time zone';

  const onShare = useCallback(async () => {
    // createURL gives `exp://…/--/event/<id>` in Expo Go and `timeleftevents://event/<id>` in a build.
    const { title, message } = buildEventShare(event, Linking.createURL(getEventPath(event.id)));
    try {
      await Share.share({ title, message }, { dialogTitle: 'Share event', subject: title });
    } catch {
      // The share sheet failed to open. Nothing to recover; the user can try again.
    }
  }, [event]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: type }} />

      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>
          {type}
        </Text>
        <Text
          accessibilityLabel={`Status: ${STATUS_LABELS[status]}`}
          style={[
            styles.status,
            { color: status === 'cancelled' ? colors.cancelled : status === 'live' ? colors.live : colors.textMuted },
          ]}>
          {STATUS_LABELS[status]}
        </Text>
      </View>

      <Section label="When">
        <Text style={styles.value}>{when}</Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>{zoneNote}</Text>
      </Section>

      <Section label="Where">
        <Text style={styles.value}>{event.zone.name}</Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>
          {event.city.name}, {event.city.country}
        </Text>
      </Section>

      <Section label="Spots">
        <Text style={styles.value}>{describeSpots(event, availability)}</Text>
        {availability.fillRatio !== null && (
          <View style={[styles.track, { backgroundColor: colors.track }]}>
            <View
              style={[styles.fill, { backgroundColor: colors.accent, width: `${availability.fillRatio * 100}%` }]}
            />
          </View>
        )}
        {event.booked !== null && (
          <Text style={[styles.note, { color: colors.textMuted }]}>
            {event.booked} of {event.capacity} booked
          </Text>
        )}
      </Section>

      <ActionButton label="Share event" accessibilityLabel={`Share ${type} in ${event.city.name}`} onPress={onShare} />
    </ScrollView>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>{label}</Text>
      {children}
    </View>
  );
}

function ActionButton({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: colors.accent, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={[styles.buttonText, { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

/** A cold deep link has the list anchored underneath (see `unstable_settings` in the root layout). */
function goBackToList() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function describeSpots(event: DiningEvent, { spotsLeft, label }: Availability): string {
  if (spotsLeft === null) return 'Availability unknown';
  if (label === 'full') return 'Full';
  const spots = `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`;
  return label === 'almostFull' ? `Almost full · ${spots}` : spots;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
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
  content: {
    padding: 16,
    gap: 12,
  },
  header: {
    gap: 4,
    backgroundColor: 'transparent',
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
  },
  status: {
    fontSize: 15,
    fontWeight: '600',
  },
  section: {
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  value: {
    fontSize: 17,
    fontWeight: '500',
  },
  note: {
    fontSize: 14,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 4,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  button: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontWeight: '600',
    fontSize: 16,
  },
});
