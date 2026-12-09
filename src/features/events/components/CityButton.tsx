import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Space, Type } from '@/constants/Colors';

import { formatCityLabel } from '../logic';

interface CityButtonProps {
  cityNames: readonly string[];
  onPress: () => void;
}

/** Current city choice under the title (docs/design.md §2.2). Opens the filter sheet at its City section. */
export function CityButton({ cityNames, onPress }: CityButtonProps) {
  const c = useThemeColors();
  const label = formatCityLabel(cityNames);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`City: ${label}. Change city`}
        hitSlop={4}
        onPress={onPress}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Icon name="mappin" fallback="place" size={18} color={c.accent} />
        <Text numberOfLines={1} style={[Type.headline, styles.label, { color: c.text }]}>
          {label}
        </Text>
        <Icon name="chevron.down" fallback="expand-more" size={14} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: Space.md, paddingBottom: 6, flexDirection: 'row' },
  button: { height: 40, paddingRight: Space.xs, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
