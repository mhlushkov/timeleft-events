import { useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { useThemeColors, useTypeColors } from '@/components/Themed';
import { buttonStyles, Layout, Radius, segmentShadow, Space, Type } from '@/constants/Colors';

import type { SheetQuery } from '../hooks/useEventQuery';
import { formatResultLine } from '../logic';
import { DEFAULT_QUERY, type SortKey } from '../types';
import { TYPE_META, toTypeKey } from './typeMeta';

export interface CityOption {
  id: number;
  name: string;
}

interface FilterSheetProps {
  visible: boolean;
  /** The applied values; the sheet edits a draft copy of them. */
  value: SheetQuery;
  cities: readonly CityOption[];
  types: readonly string[];
  /** How many events the list would show with this draft (search and status chips included). */
  countFor: (draft: SheetQuery) => number;
  onApply: (draft: SheetQuery) => void;
  /** Close without applying: the draft is discarded. */
  onClose: () => void;
}

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'date', label: 'Soonest' },
  { key: 'spotsLeft', label: 'Most spots' },
  { key: 'popularity', label: 'Most popular' },
];

const RESET: SheetQuery = {
  cityIds: DEFAULT_QUERY.cityIds,
  types: DEFAULT_QUERY.types,
  onlyAvailable: DEFAULT_QUERY.onlyAvailable,
  sort: DEFAULT_QUERY.sort,
};

/**
 * Sort + filters (docs/design.md §5), plus a City section: the city picker from the spec is out of
 * scope, so city lives here. iOS page sheet (swipe down = discard), slide-up modal on Android.
 */
export function FilterSheet({ visible, onClose, ...props }: FilterSheetProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      onRequestClose={onClose}>
      {/* Mounted only while open, so every opening starts from the applied values. */}
      {visible && <SheetBody onClose={onClose} {...props} />}
    </Modal>
  );
}

function SheetBody({ value, cities, types, countFor, onApply, onClose }: Omit<FilterSheetProps, 'visible'>) {
  const c = useThemeColors();
  const typeColors = useTypeColors();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<SheetQuery>(value);

  const toggle = <T,>(list: readonly T[], item: T): T[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const count = countFor(draft);
  const draftCityNames = cities.filter((city) => draft.cityIds.includes(city.id)).map((city) => city.name);
  const showLabel = `Show ${formatResultLine(count, draftCityNames)}`;

  return (
    <View style={[styles.sheet, { backgroundColor: c.surface }]}>
      {Platform.OS === 'ios' && <View style={[styles.grabber, { backgroundColor: c.borderStrong }]} />}

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset filters"
          onPress={() => setDraft(RESET)}
          style={styles.headerButton}>
          <Text style={[Type.body, { color: c.accent }]}>Reset</Text>
        </Pressable>
        <Text accessibilityRole="header" style={[Type.headline, { color: c.text }]}>
          Filters
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          onPress={onClose}
          style={[styles.headerButton, styles.closeHit]}>
          <View style={[styles.closeCircle, { backgroundColor: c.surfaceAlt }]}>
            <Icon name="xmark" fallback="✕" size={13} color={c.textMuted} />
          </View>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Section label="Sort by">
          <View accessibilityRole="radiogroup" style={[styles.segmented, { backgroundColor: c.surfaceAlt }]}>
            {SORT_OPTIONS.map((option) => {
              const selected = draft.sort === option.key;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="radio"
                  accessibilityLabel={`Sort by ${option.label}`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setDraft((d) => ({ ...d, sort: option.key }))}
                  style={[styles.segment, selected && [styles.segmentSelected, { backgroundColor: c.surface }]]}>
                  <Text style={[Type.chip, { color: c.text }, selected && styles.bold]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section label="City">
          <View style={styles.wrap}>
            {cities.map((city) => {
              const selected = draft.cityIds.includes(city.id);
              return (
                <Pressable
                  key={city.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={city.name}
                  hitSlop={2}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setDraft((d) => ({ ...d, cityIds: toggle(d.cityIds, city.id) }))}
                  style={[
                    styles.optionChip,
                    selected
                      ? { backgroundColor: c.selectedFill, borderColor: c.selectedFill }
                      : { backgroundColor: c.surface, borderColor: c.border },
                  ]}>
                  <Text style={[Type.chip, { color: selected ? c.onSelected : c.text }, selected && styles.bold]}>
                    {city.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section label="Type">
          <View style={styles.wrap}>
            {types.map((type) => {
              const key = toTypeKey(type);
              const meta = TYPE_META[key];
              const color = typeColors[key];
              const selected = draft.types.includes(type);
              return (
                <Pressable
                  key={type}
                  accessibilityRole="checkbox"
                  accessibilityLabel={meta.label}
                  hitSlop={2}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setDraft((d) => ({ ...d, types: toggle(d.types, type) }))}
                  style={[
                    styles.optionChip,
                    selected
                      ? { backgroundColor: color.tile, borderColor: color.fg, borderWidth: 1.5 }
                      : { backgroundColor: c.surface, borderColor: c.border },
                  ]}>
                  <Icon name={meta.symbol} fallback={meta.fallback} size={18} color={color.fg} />
                  <Text style={[Type.chip, { color: c.text }, selected && styles.bold]}>{meta.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <View style={[styles.switchRow, { backgroundColor: c.background }]}>
          <View style={styles.fill}>
            <Text style={[Type.body, { color: c.text }]}>Only with spots left</Text>
            <Text style={[Type.footnote, styles.regular, { color: c.textMuted }]}>Hides full events</Text>
          </View>
          <Switch
            accessibilityLabel="Only with spots left"
            value={draft.onlyAvailable}
            onValueChange={(onlyAvailable) => setDraft((d) => ({ ...d, onlyAvailable }))}
            trackColor={{ true: c.live, false: c.track }}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: c.border, paddingBottom: insets.bottom + Space.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={showLabel}
          onPress={() => onApply(draft)}
          style={({ pressed }) => [buttonStyles.primary, { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 }]}>
          <Text style={[Type.headline, { color: c.onAccent }]}>{showLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const c = useThemeColors();
  return (
    <View style={styles.section}>
      <Text style={[Type.footnote, { color: c.textMuted }]}>{label}</Text>
      {children}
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
  closeHit: { alignItems: 'center' },
  closeCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: Space.md, paddingTop: Space.xs, paddingBottom: Space.xl, gap: Space.xl },
  section: { gap: Space.xs },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: Radius.md },
  segment: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: segmentShadow,
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.xs },
  optionChip: {
    height: 40, // + hitSlop 2 → 44
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchRow: {
    minHeight: 52,
    borderRadius: Radius.lg,
    paddingLeft: Space.md,
    paddingRight: 14,
    paddingVertical: Space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  fill: { flex: 1 },
  bold: { fontWeight: '600' },
  regular: { fontWeight: '400' },
  footer: { paddingHorizontal: Space.md, paddingTop: Space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
