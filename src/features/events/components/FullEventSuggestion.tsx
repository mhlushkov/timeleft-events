import { StyleSheet, Text, View } from 'react-native';

import { TrackedPressable, useTrackOnce } from '@/analytics/react';
import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { Radius, Space, Type } from '@/constants/Colors';
import { APP_LOCALE } from '@/constants/Locale';

import { getEventDateParts } from '../logic';
import type { DiningEvent } from '../types';
import { TYPE_META, toTypeKey } from './typeMeta';

interface FullEventSuggestionProps {
  /** The full event. */
  event: DiningEvent;
  /** Its alternatives, soonest first (findSimilarEvents). Not rendered when empty. */
  similar: readonly DiningEvent[];
  onPress: () => void;
}

/** "This one is full · 6 other dinners in Madrid · Next: Sat 13 Feb at 20:30 →". Becomes the main action. */
export function FullEventSuggestion({ event, similar, onPress }: FullEventSuggestionProps) {
  const c = useThemeColors();
  const typeKey = toTypeKey(event.type);
  const meta = TYPE_META[typeKey];
  const typeColor = useTypeColors()[typeKey];
  const [next] = similar;
  // Seen vs tapped tells us whether people use the suggestion. Once per full event.
  useTrackOnce(
    next
      ? {
          name: 'TML_full_event_suggestion_impression',
          elementId: 'full_event_suggestion',
          relatedEventId: event.id,
          props: { similarCount: similar.length },
        }
      : null,
    event.id,
  );
  if (!next) return null;

  const kind = (similar.length === 1 ? meta.label : meta.plural).toLowerCase();
  const title = `${similar.length} other ${kind} in ${event.city.name}`;
  const d = getEventDateParts(next.startsAt, next.city.timeZone, APP_LOCALE);
  const nextLine = `Next: ${d.weekday} ${d.day} ${d.month} at ${d.time}`;

  return (
    <TrackedPressable
      analytics={{
        name: 'TML_full_event_suggestion_click',
        elementId: 'full_event_suggestion',
        relatedEventId: event.id,
        props: { similarCount: similar.length },
      }}
      accessibilityRole="button"
      accessibilityLabel={`This one is full. ${title}. ${nextLine}. Show them`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: typeColor.tile, opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.text}>
        <Text style={[Type.footnote, { color: typeColor.fg }]}>This one is full</Text>
        <Text numberOfLines={1} style={[Type.headline, { color: c.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[Type.subhead, { color: c.textMuted }]}>
          {nextLine}
        </Text>
      </View>
      <View style={[styles.arrow, { backgroundColor: c.accent }]}>
        <Icon name="arrow.right" fallback="arrow-forward" size={20} color={c.onAccent} />
      </View>
    </TrackedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    paddingVertical: Space.sm,
    paddingLeft: Space.md,
    paddingRight: Space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
