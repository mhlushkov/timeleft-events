import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Space, Type } from '@/constants/Colors';

import { SORT_OPTIONS, sortLabel, type SortMenuProps } from './sortOptions';

const MENU_WIDTH = 236;
const GAP = 6;

interface Anchor {
  top: number;
  right: number;
}

/**
 * Android / web: a small popover under the button, styled after the iOS menu in the design.
 * iOS uses the system menu (SortMenu.ios.tsx).
 */
export function SortMenu({ sort, onChange }: SortMenuProps) {
  const c = useThemeColors();
  const { width } = useWindowDimensions();
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Where the button is on screen; until measured the menu sits top-right, hidden.
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const open = () => {
    setAnchor(null);
    setIsOpen(true);
    trigger.current?.measureInWindow((x, y, w, h) =>
      setAnchor({ top: y + h + GAP, right: Math.max(Space.md, width - (x + w)) }),
    );
  };
  const close = () => setIsOpen(false);

  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={`Sort: ${sortLabel(sort)}. Change sort`}
        accessibilityState={{ expanded: isOpen }}
        hitSlop={4}
        onPress={open}
        style={({ pressed }) => [styles.trigger, { backgroundColor: pressed ? c.pressed : c.surfaceAlt }]}>
        <Text style={[Type.chip, { color: c.textMuted }]}>Sort:</Text>
        <Text style={[Type.chip, styles.bold, { color: c.text }]}>{sortLabel(sort)}</Text>
        <Icon name="chevron.down" fallback="expand-more" size={14} color={c.text} />
      </Pressable>

      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close sort menu" style={StyleSheet.absoluteFill} onPress={close} />
        {isOpen && (
          <View
            accessibilityRole="menu"
            accessibilityLabel="Sort events"
            style={[
              styles.menu,
              { top: anchor?.top ?? 0, right: anchor?.right ?? Space.md, opacity: anchor ? 1 : 0 },
              { backgroundColor: c.surface },
            ]}>
            <Text style={[Type.footnote, styles.title, { color: c.textMuted }]}>Sort events</Text>
            {SORT_OPTIONS.map((option) => {
              const selected = option.key === sort;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="radio"
                  accessibilityLabel={`Sort by ${option.label}`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    close();
                    if (!selected) onChange(option.key);
                  }}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: c.pressed }]}>
                  <View style={styles.check}>
                    {selected && <Icon name="checkmark" fallback="check" size={15} color={c.text} />}
                  </View>
                  <Text style={[Type.body, styles.fill, { color: c.text }, selected && styles.bold]}>{option.label}</Text>
                  <Icon name={option.symbol} fallback={option.fallback} size={18} color={c.text} />
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 36,
    borderRadius: 18,
    paddingLeft: 10,
    paddingRight: Space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    paddingVertical: 6,
    borderRadius: 24,
    shadowColor: '#1B1714',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  title: { fontWeight: '500', paddingTop: Space.xs, paddingBottom: 6, paddingLeft: 44, paddingRight: 18 },
  item: { height: 44, flexDirection: 'row', alignItems: 'center', paddingRight: 18 },
  check: { width: 44, alignItems: 'center' },
  fill: { flex: 1 },
  bold: { fontWeight: '600' },
});
