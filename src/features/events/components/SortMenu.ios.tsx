import { HStack, Host, Image, Label, Menu, Picker, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  backgroundOverlay,
  clipShape,
  font,
  foregroundStyle,
  padding,
  pickerStyle,
  tag,
} from '@expo/ui/swift-ui/modifiers';
import { useColorScheme } from 'react-native';

import { useThemeColors } from '@/components/Themed';

import type { SortKey } from '../types';
import { SORT_OPTIONS, sortLabel, type SortMenuProps } from './sortOptions';

const isSortKey = (value: unknown): value is SortKey => SORT_OPTIONS.some((o) => o.key === value);

/**
 * "Sort: Soonest ⌄" that opens the system menu on tap (design: "Sort — native menu, no sheet").
 * An inline Picker inside a Menu gives the native look: section title, leading checkmark, trailing icon.
 */
export function SortMenu({ sort, onChange }: SortMenuProps) {
  const c = useThemeColors();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  return (
    <Host matchContents colorScheme={scheme}>
      <Menu
        label={
          <HStack
            spacing={6}
            modifiers={[
              padding({ leading: 10, trailing: 8, top: 8, bottom: 8 }),
              backgroundOverlay({ color: c.surfaceAlt }),
              clipShape('capsule'),
              accessibilityLabel(`Sort: ${sortLabel(sort)}. Change sort`),
            ]}>
            <Text modifiers={[font({ size: 15, weight: 'medium' }), foregroundStyle(c.textMuted)]}>Sort:</Text>
            <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(c.text)]}>{sortLabel(sort)}</Text>
            <Image systemName="chevron.down" size={12} color={c.text} />
          </HStack>
        }>
        <Picker<SortKey>
          testID="sort_menu"
          label="Sort events"
          selection={sort}
          onSelectionChange={(next) => {
            if (isSortKey(next) && next !== sort) onChange(next);
          }}
          modifiers={[pickerStyle('inline')]}>
          {SORT_OPTIONS.map((option) => (
            <Label key={option.key} title={option.label} systemImage={option.symbol} modifiers={[tag(option.key)]} />
          ))}
        </Picker>
      </Menu>
    </Host>
  );
}
