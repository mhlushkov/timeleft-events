import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text, useThemeColors } from '@/components/Themed';

import type { DiningEvent } from '../types';

interface EventCardProps {
  event: DiningEvent;
  /** Keep it stable (module-level or memoised) so memoised rows do not re-render. */
  onPress: (id: string) => void;
}

export const EventCard = memo(function EventCard({ event, onPress }: EventCardProps) {
  const colors = useThemeColors();
  const when = formatStartsAt(event.startsAt, event.city.timeZone);
  const where = `${event.zone.name} · ${event.city.name}`;
  const capacity = describeCapacity(event);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${capitalize(event.type)}, ${when}, ${where}, ${capacity.label}`}
      accessibilityHint="Opens the event details"
      onPress={() => onPress(event.id)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <View style={styles.header}>
        <Text style={styles.type}>{capitalize(event.type)}</Text>
        {event.cancelled && <Text style={[styles.cancelled, { color: colors.danger }]}>Cancelled</Text>}
      </View>
      <Text style={[styles.meta, { color: colors.mutedText }]}>{when}</Text>
      <Text style={[styles.meta, { color: colors.mutedText }]}>{where}</Text>
      {capacity.ratio !== null && (
        <View style={[styles.track, { backgroundColor: colors.track }]}>
          <View style={[styles.fill, { backgroundColor: colors.tint, width: `${capacity.ratio * 100}%` }]} />
        </View>
      )}
      <Text style={[styles.meta, { color: colors.mutedText }]}>{capacity.label}</Text>
    </Pressable>
  );
});

function describeCapacity({ booked, capacity }: DiningEvent): { ratio: number | null; label: string } {
  if (booked === null) return { ratio: null, label: 'Availability unknown' };
  const ratio = capacity === 0 ? 1 : booked / capacity;
  return { ratio, label: `${booked} of ${capacity} booked` };
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// Temporary: replaced by logic/format.ts (Task 3a) in Task 5a.
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatStartsAt(startsAt: number, timeZone: string | null): string {
  const key = timeZone ?? 'device';
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone ?? undefined,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(startsAt);
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  type: {
    fontSize: 17,
    fontWeight: '600',
  },
  cancelled: {
    fontSize: 13,
    fontWeight: '600',
  },
  meta: {
    fontSize: 14,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
