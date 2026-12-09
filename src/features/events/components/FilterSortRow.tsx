import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Space, Type } from '@/constants/Colors';

import type { SortKey } from '../types';
import { SortMenu } from './SortMenu';

interface FilterSortRowProps {
  activeFilters: number;
  sort: SortKey;
  /** Opens the filter sheet. */
  onOpenFilters: () => void;
  /** Sort applies straight from its menu, no sheet. */
  onSortChange: (sort: SortKey) => void;
}

/** "Filters" with an active-group badge on the left, the sort menu on the right (docs/design.md §2.5). */
export function FilterSortRow({ activeFilters, sort, onOpenFilters, onSortChange }: FilterSortRowProps) {
  const c = useThemeColors();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={activeFilters > 0 ? `Filters, ${activeFilters} active` : 'Filters'}
        hitSlop={4}
        onPress={onOpenFilters}
        style={({ pressed }) => [
          styles.filterButton,
          activeFilters > 0 && styles.filterButtonWithBadge,
          { backgroundColor: pressed ? c.pressed : c.surface, borderColor: c.border },
        ]}>
        <Icon name="slider.horizontal.3" fallback="tune" size={16} color={c.text} />
        <Text style={[Type.chip, styles.bold, { color: c.text }]}>Filters</Text>
        {activeFilters > 0 && (
          <View style={[styles.badge, { backgroundColor: c.accent }]}>
            <Text style={[Type.badge, styles.badgeText, { color: c.onAccent }]}>{activeFilters}</Text>
          </View>
        )}
      </Pressable>

      <SortMenu sort={sort} onChange={onSortChange} />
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
  bold: { fontWeight: '600' },
});
