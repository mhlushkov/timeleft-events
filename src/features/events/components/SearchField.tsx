import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { Layout, Radius, Space } from '@/constants/Colors';

interface SearchFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  onClear: () => void;
  /** The keyboard's Search key. */
  onSubmit: () => void;
}

/** docs/design.md §2.3. Own clear button instead of iOS clearButtonMode (same look on Android). */
export function SearchField({ value, onChangeText, onClear, onSubmit }: SearchFieldProps) {
  const c = useThemeColors();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.field,
        { backgroundColor: c.surfaceAlt, borderColor: focused ? c.accent : 'transparent' },
      ]}>
      <Icon name="magnifyingglass" fallback="search" size={17} color={c.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="Search dinner, Soho, Zürich…"
        placeholderTextColor={c.textMuted}
        accessibilityLabel="Search events"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        selectionColor={c.accent}
        style={[styles.input, { color: c.text }]}
      />
      {value !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={Layout.hitSlop}
          onPress={onClear}
          style={styles.clear}>
          <Icon name="xmark.circle.fill" fallback="cancel" size={18} color={c.barNeutral} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 2,
    paddingLeft: Space.sm - 2,
    paddingRight: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    marginHorizontal: Space.md,
  },
  input: { flex: 1, fontSize: 17, lineHeight: 22, paddingVertical: 0 },
  clear: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
