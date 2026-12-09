import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';

export type SymbolName = Extract<SymbolViewProps['name'], string>;
export type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

interface IconProps {
  /** SF Symbol, iOS only. */
  name: SymbolName;
  /** Material icon shown where SF Symbols are not available (Android, web). */
  fallback: MaterialIconName;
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
        <MaterialIcons
          name={fallback}
          size={size}
          color={color}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      }
    />
  );
}
