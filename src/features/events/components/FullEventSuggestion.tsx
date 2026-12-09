import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  if (!next) return null;

  const kind = (similar.length === 1 ? meta.label : meta.plural).toLowerCase();
  const title = `${similar.length} other ${kind} in ${event.city.name}`;
  const d = getEventDateParts(next.startsAt, next.city.timeZone, APP_LOCALE);
  const nextLine = `Next: ${d.weekday} ${d.day} ${d.month} at ${d.time}`;

  return (
    <Pressable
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
        <Icon name="arrow.right" fallback="→" size={20} color={c.onAccent} />
      </View>
    </Pressable>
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
