import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Space, Type } from '@/constants/Colors';

import type { SortKey } from '../types';

const SORT_LABELS: Record<SortKey, string> = {
  date: 'Soonest',
  spotsLeft: 'Most spots',
  popularity: 'Most popular',
};

interface FilterSortRowProps {
  activeFilters: number;
  sort: SortKey;
  /** Both buttons open the filter sheet (sort is its first section). */
  onOpenSheet: () => void;
}

/** "Filters" with an active-group badge on the left, current sort on the right (docs/design.md §2.5). */
export function FilterSortRow({ activeFilters, sort, onOpenSheet }: FilterSortRowProps) {
  const c = useThemeColors();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={activeFilters > 0 ? `Filters, ${activeFilters} active` : 'Filters'}
        hitSlop={4}
        onPress={onOpenSheet}
        style={({ pressed }) => [
          styles.filterButton,
          activeFilters > 0 && styles.filterButtonWithBadge,
          { backgroundColor: pressed ? c.pressed : c.surface, borderColor: c.border },
        ]}>
        <Icon name="slider.horizontal.3" fallback="⚙︎" size={16} color={c.text} />
        <Text style={[Type.chip, styles.bold, { color: c.text }]}>Filters</Text>
        {activeFilters > 0 && (
          <View style={[styles.badge, { backgroundColor: c.accent }]}>
            <Text style={[Type.badge, styles.badgeText, { color: c.onAccent }]}>{activeFilters}</Text>
          </View>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sort: ${SORT_LABELS[sort]}. Change sort`}
        hitSlop={8}
        onPress={onOpenSheet}
        style={styles.sortButton}>
        <Text style={[Type.chip, { color: c.textMuted }]}>Sort:</Text>
        <Text style={[Type.chip, styles.bold, { color: c.text }]}>{SORT_LABELS[sort]}</Text>
        <Icon name="chevron.down" fallback="⌄" size={14} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: Space.sm,
    paddingHorizontal: Space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterButton: {
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    paddingLeft: Space.sm,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  filterButtonWithBadge: { paddingRight: Space.xs },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { lineHeight: 20 },
  sortButton: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontWeight: '600' },
});
