import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TrackedPressable, type ListItemTracking } from '@/analytics/react';
import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { Layout, Radius, Space, Type } from '@/constants/Colors';
import { APP_LOCALE } from '@/constants/Locale';

import { getEventDateParts } from '../logic';
import type { DiningEvent, EventStatus } from '../types';
import { capacityView } from './capacityView';
import { StatusBadge } from './StatusBadge';
import { TYPE_META, toTypeKey } from './typeMeta';

interface EventCardProps {
  event: DiningEvent;
  /** Computed by the list from `now`, so the card stays a pure function of its props. */
  status: EventStatus;
  /** Keep it stable (module-level or memoised) so memoised rows do not re-render. */
  onPress: (id: string) => void;
  /**
   * Required: a list card is always measured. The card tracks its click with this element id; the list
   * passes the same module-level object to `useImpressionTracking` for the impression.
   */
  tracking: ListItemTracking;
  /** Row index in the list, sent with the click. */
  position: number;
}

const STATUS_WORD: Record<EventStatus, string | null> = {
  upcoming: null,
  live: 'Live',
  past: 'Past',
  cancelled: 'Cancelled',
};

/** Fixed-height list row (docs/design.md §3). No shadow, no animation. Tap → detail. */
export const EventCard = memo(function EventCard({ event, status, onPress, tracking, position }: EventCardProps) {
  const c = useThemeColors();
  const typeKey = toTypeKey(event.type);
  const typeColor = useTypeColors()[typeKey];
  const meta = TYPE_META[typeKey];
  const date = getEventDateParts(event.startsAt, event.city.timeZone, APP_LOCALE);
  const capacity = capacityView(c, status, event);

  // Past and cancelled are muted with colour, not opacity (opacity breaks AA contrast).
  const muted = status === 'past' || status === 'cancelled';
  const stubBg = muted ? c.surfaceAlt : typeColor.tile;
  const stubFg = muted ? c.textMuted : typeColor.fg;
  const timeColor = muted ? c.textMuted : c.text;

  const a11yLabel = [
    meta.label,
    `${date.weekday} ${date.day} ${date.month} at ${date.time}`,
    event.zone.name,
    event.city.name,
    STATUS_WORD[status],
    capacity.label,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <TrackedPressable
      analytics={{
        name: 'TML_event_card_click',
        elementId: tracking.elementId,
        relatedEventId: event.id,
        props: { position },
      }}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint="Opens the event details"
      onPress={() => onPress(event.id)}
      android_ripple={{ color: c.pressed }}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? c.pressed : c.surface, borderColor: status === 'live' ? c.live : c.border },
      ]}>
      <View style={[styles.stub, { backgroundColor: stubBg }]}>
        <Text style={[Type.stubLabel, { color: stubFg }]}>{date.weekday}</Text>
        <Text style={[Type.stubDay, { color: stubFg }]}>{date.day}</Text>
        <Text style={[Type.stubLabel, { color: stubFg }]}>{date.month}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.row1}>
          <Text
            style={[Type.cardTime, { color: timeColor }, status === 'cancelled' && styles.strike]}>
            {date.time}
          </Text>
          <View style={styles.typeTag}>
            <Icon name={meta.symbol} fallback={meta.fallback} size={16} color={stubFg} />
            <Text style={[Type.tag, { color: stubFg }]}>{meta.label}</Text>
          </View>
          <View style={styles.spacer} />
          <StatusBadge status={status} />
        </View>

        <Text numberOfLines={1} style={[Type.subhead, { color: c.textMuted }]}>
          {event.zone.name} · {event.city.name}
        </Text>

        <View style={styles.row3}>
          {capacity.showBar && (
            <View style={[styles.track, { backgroundColor: c.track }]}>
              <View
                style={[styles.fill, { backgroundColor: capacity.fill, width: `${capacity.ratio * 100}%` }]}
              />
            </View>
          )}
          <Text
            numberOfLines={1}
            style={[Type.caption, Type.tabular, { color: capacity.color, fontWeight: capacity.weight }]}>
            {capacity.label}
          </Text>
        </View>
      </View>
    </TrackedPressable>
  );
});

const styles = StyleSheet.create({
  card: {
    height: Layout.cardHeight,
    flexDirection: 'row',
    gap: Space.sm,
    padding: Space.sm,
    borderRadius: Radius.card,
    borderWidth: 1,
    overflow: 'hidden', // keeps the Android ripple inside the rounded corners
  },
  stub: { width: 60, height: 78, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', gap: 1 },
  body: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  row1: { height: 24, flexDirection: 'row', alignItems: 'center', gap: Space.xs },
  typeTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  spacer: { flex: 1 },
  row3: { height: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  strike: { textDecorationLine: 'line-through' },
});
