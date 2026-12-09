import { StyleSheet, Text, View } from 'react-native';

import { useThemeColors } from '@/components/Themed';
import { Type } from '@/constants/Colors';

import type { EventStatus } from '../types';

const LABELS: Record<Exclude<EventStatus, 'upcoming'>, string> = {
  live: 'Live',
  past: 'Past',
  cancelled: 'Cancelled',
};

/** Status written in text (never colour alone). Upcoming is the normal case and has no badge. */
export function StatusBadge({ status }: { status: EventStatus }) {
  const c = useThemeColors();
  if (status === 'upcoming') return null;

  const { bg, fg } =
    status === 'live'
      ? { bg: c.liveSoft, fg: c.live }
      : status === 'past'
        ? { bg: c.pastSoft, fg: c.past }
        : { bg: c.cancelledSoft, fg: c.cancelled };

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {status === 'live' && <View style={[styles.dot, { backgroundColor: fg }]} />}
      <Text style={[Type.badge, { color: fg }]}>{LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { height: 22, paddingHorizontal: 8, borderRadius: 11, flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
