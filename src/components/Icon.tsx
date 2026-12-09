import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text } from 'react-native';

export type SymbolName = Extract<SymbolViewProps['name'], string>;

interface IconProps {
  /** SF Symbol, iOS only. */
  name: SymbolName;
  /** Shown where SF Symbols are not available (Android, web): an emoji or a plain glyph. */
  fallback: string;
  size: number;
  color: string;
}

/** Decorative icon: hidden from screen readers, the surrounding control carries the label. */
export function Icon({ name, fallback, size, color }: IconProps) {
  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={color}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      fallback={
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ fontSize: size * 0.9, lineHeight: size + 2, color }}>
          {fallback}
        </Text>
      }
    />
  );
}
