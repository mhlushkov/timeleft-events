import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Layout, Radius, Space, Type } from '@/constants/Colors';

export interface CityOption {
  id: number;
  name: string;
  country: string;
  /** Events in this city with the current search and filters (city aside). */
  count: number;
}

interface CityPickerProps {
  visible: boolean;
  /** Alphabetical, accents kept (Kraków, São Paulo, Zürich). */
  cities: readonly CityOption[];
  /** Applied selection; `[]` = all cities. The picker edits a draft copy. */
  selectedIds: readonly number[];
  onDone: (cityIds: number[]) => void;
  /** Cancel or swipe down: the draft is discarded. */
  onCancel: () => void;
}

/** City choice (docs/design.md §4.3). Multi-select; nothing selected means all cities. */
export function CityPicker({ visible, onCancel, ...props }: CityPickerProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      onRequestClose={onCancel}>
      {/* Mounted only while open, so every opening starts from the applied selection. */}
      {visible && <PickerBody onCancel={onCancel} {...props} />}
    </Modal>
  );
}

function PickerBody({ cities, selectedIds, onDone, onCancel }: Omit<CityPickerProps, 'visible'>) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<number[]>([...selectedIds]);
  const total = cities.reduce((sum, city) => sum + city.count, 0);
  const allSelected = draft.length === 0;

  const toggle = (id: number) => setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));

  return (
    <View style={[styles.sheet, { backgroundColor: c.surface }]}>
      {Platform.OS === 'ios' && <View style={[styles.grabber, { backgroundColor: c.borderStrong }]} />}

      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onCancel} style={styles.headerButton}>
          <Text style={[Type.body, { color: c.accent }]}>Cancel</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[Type.headline, { color: c.text }]}>
          Cities
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done"
          onPress={() => onDone(draft)}
          style={[styles.headerButton, styles.headerButtonRight]}>
          <Text style={[Type.headline, { color: c.accent }]}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + Space.md }}>
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel={`All cities, ${total} events`}
          accessibilityState={{ checked: allSelected }}
          onPress={() => setDraft([])}
          style={[
            styles.allCities,
            { backgroundColor: c.background, borderColor: allSelected ? c.selectedFill : 'transparent' },
          ]}>
          <Icon name="globe" fallback="🌐" size={20} color={c.text} />
          <Text style={[Type.headline, styles.fill, { color: c.text }]}>All cities</Text>
          <Text style={[Type.subhead, Type.tabular, { color: c.textMuted }]}>{total}</Text>
        </Pressable>

        <Text style={[Type.footnote, styles.sectionLabel, { color: c.textMuted }]}>Pick one or more</Text>

        {cities.map((city) => {
          const selected = draft.includes(city.id);
          return (
            <Pressable
              key={city.id}
              accessibilityRole="checkbox"
              accessibilityLabel={`${city.name}, ${city.country}, ${city.count} ${city.count === 1 ? 'event' : 'events'}`}
              accessibilityState={{ checked: selected }}
              onPress={() => toggle(city.id)}
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: c.border, backgroundColor: pressed ? c.pressed : 'transparent' },
              ]}>
              <View style={styles.names}>
                <Text numberOfLines={1} style={[Type.body, { color: c.text }, selected && styles.bold]}>
                  {city.name}
                </Text>
                <Text numberOfLines={1} style={[Type.caption, styles.country, { color: c.textMuted }]}>
                  {city.country}
                </Text>
              </View>
              <Text style={[Type.subhead, Type.tabular, { color: c.textMuted }]}>{city.count}</Text>
              <View
                style={[
                  styles.check,
                  selected
                    ? { backgroundColor: c.selectedFill, borderColor: c.selectedFill }
                    : { borderColor: c.borderStrong },
                ]}>
                {selected && <Icon name="checkmark" fallback="✓" size={13} color={c.onSelected} />}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginTop: 6 },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xs,
  },
  headerButton: { minWidth: Layout.minTouch, minHeight: Layout.minTouch, justifyContent: 'center', paddingHorizontal: Space.xs },
  headerButtonRight: { alignItems: 'flex-end' },
  allCities: {
    height: 52,
    marginHorizontal: Space.md,
    marginTop: Space.xs,
    paddingHorizontal: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  sectionLabel: { paddingTop: 18, paddingHorizontal: Space.lg, paddingBottom: 6 },
  row: {
    height: 48,
    marginHorizontal: Space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  names: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  country: { fontWeight: '400', flexShrink: 1 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  bold: { fontWeight: '600' },
});
