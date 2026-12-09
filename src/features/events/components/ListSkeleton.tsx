import { ScrollView, StyleSheet, View } from 'react-native';

import { useThemeColors } from '@/components/Themed';
import { Layout, Radius, Space } from '@/constants/Colors';

const CARDS = [0, 1, 2, 3, 4];
const CHIP_WIDTHS = [66, 108, 72, 72];

/**
 * First load with no cache (docs/design.md §6): the list's own geometry in placeholder blocks,
 * static (no shimmer), so nothing jumps when the events arrive.
 */
export function ListSkeleton() {
  const c = useThemeColors();
  const block = { backgroundColor: c.surfaceAlt };
  return (
    <ScrollView
      scrollEnabled={false}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: c.background }}
      accessible
      accessibilityLabel="Loading events"
      accessibilityRole="progressbar">
      <View style={[styles.search, block]} />
      <View style={styles.chips}>
        {CHIP_WIDTHS.map((width, i) => (
          <View key={i} style={[styles.chip, block, { width }]} />
        ))}
      </View>
      <View style={[styles.resultLine, block]} />
      <View style={styles.cards}>
        {CARDS.map((i) => (
          <View key={i} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={[styles.stub, block]} />
            <View style={styles.body}>
              <View style={[styles.lineLarge, block]} />
              <View style={[styles.lineSmall, block]} />
              <View style={[styles.bar, block]} />
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  search: { height: 44, borderRadius: Radius.md, marginHorizontal: Space.md, marginTop: 46 },
  chips: { flexDirection: 'row', gap: Space.xs, paddingHorizontal: Space.md, marginTop: Space.sm },
  chip: { height: 36, borderRadius: 18 },
  resultLine: { width: 80, height: 10, borderRadius: 5, marginHorizontal: Space.md, marginTop: Space.lg, marginBottom: Space.sm },
  cards: { paddingHorizontal: Space.md, gap: Layout.cardGap },
  card: {
    height: Layout.cardHeight,
    flexDirection: 'row',
    gap: Space.sm,
    padding: Space.sm,
    borderRadius: Radius.card,
    borderWidth: 1,
  },
  stub: { width: 60, height: 78, borderRadius: Radius.md },
  body: { flex: 1, justifyContent: 'space-between', paddingVertical: 2 },
  lineLarge: { width: 120, height: 16, borderRadius: 4 },
  lineSmall: { width: '60%', height: 12, borderRadius: 4 },
  bar: { width: '100%', height: 6, borderRadius: 3 },
});
