import { memo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { TrackedPressable } from '@/analytics/react';
import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Layout, Space, Type } from '@/constants/Colors';

import { EVENT_STATUSES, type EventStatus, type StatusCounts } from '../types';

const LABELS: Record<EventStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Live',
  past: 'Past',
  cancelled: 'Cancelled',
};

interface StatusChipsProps {
  /** `[]` = All. */
  selected: readonly EventStatus[];
  /** Counts before the status filter, so every chip says what tapping it would show. */
  counts: StatusCounts;
  onSelectAll: () => void;
  onToggle: (status: EventStatus) => void;
}

/** Status summary and filter in one row (docs/design.md §2.4). */
export const StatusChips = memo(function StatusChips({ selected, counts, onSelectAll, onToggle }: StatusChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}>
      <Chip status="all" label="All" count={counts.total} selected={selected.length === 0} onPress={onSelectAll} />
      {EVENT_STATUSES.map((status) => (
        <Chip
          key={status}
          status={status}
          label={LABELS[status]}
          count={counts[status]}
          selected={selected.includes(status)}
          live={status === 'live'}
          onPress={() => onToggle(status)}
        />
      ))}
    </ScrollView>
  );
});

interface ChipProps {
  status: EventStatus | 'all';
  label: string;
  count: number;
  selected: boolean;
  live?: boolean;
  onPress: () => void;
}

function Chip({ status, label, count, selected, live = false, onPress }: ChipProps) {
  const c = useThemeColors();
  return (
    <TrackedPressable
      // `selected` is the state after the tap: "All" always ends up selected, a status chip toggles.
      analytics={{
        name: 'TML_status_chip_click',
        elementId: 'status_chip',
        relatedEventId: null,
        props: { status, selected: status === 'all' || !selected },
      }}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count} ${count === 1 ? 'event' : 'events'}`}
      accessibilityState={{ selected }}
      hitSlop={Layout.hitSlop}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipWithCheck,
        selected
          ? { backgroundColor: c.selectedFill, borderColor: c.selectedFill }
          : { backgroundColor: pressed ? c.pressed : c.surface, borderColor: c.border },
      ]}>
      {selected && <Icon name="checkmark" fallback="check" size={14} color={c.onSelected} />}
      {live && <View style={[styles.liveDot, { backgroundColor: selected ? c.liveDotOnSelected : c.live }]} />}
      <Text style={[Type.chip, { color: selected ? c.onSelected : c.text }, selected && styles.selectedLabel]}>
        {label}
      </Text>
      <Text style={[Type.chip, Type.tabular, styles.count, { color: selected ? c.onSelectedMuted : c.textMuted }]}>
        {count}
      </Text>
    </TrackedPressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginTop: Space.sm },
  row: { paddingHorizontal: Space.md, gap: Space.xs },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipWithCheck: { paddingLeft: 10 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  selectedLabel: { fontWeight: '600' },
  count: { fontWeight: '600' },
});
