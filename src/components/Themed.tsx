import {
  Text as DefaultText,
  View as DefaultView,
  type TextProps as DefaultTextProps,
  type ViewProps as DefaultViewProps,
} from 'react-native';

import { useColorScheme } from './useColorScheme';

import { Colors, TypeColors, type ThemeColors, type TypeColor, type TypeKey } from '@/constants/Colors';

type ThemeProps = {
  lightColor?: string;
  darkColor?: string;
};

export type TextProps = ThemeProps & DefaultTextProps;
export type ViewProps = ThemeProps & DefaultViewProps;

export function useThemeColor(props: { light?: string; dark?: string }, colorName: keyof ThemeColors) {
  const theme = useColorScheme();
  return props[theme] ?? Colors[theme][colorName];
}

export function useThemeColors(): ThemeColors {
  return Colors[useColorScheme()];
}

export function useTypeColors(): Record<TypeKey, TypeColor> {
  return TypeColors[useColorScheme()];
}

export function Text(props: TextProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');

  return <DefaultText style={[{ color }, style]} {...otherProps} />;
}

export function View(props: ViewProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');

  return <DefaultView style={[{ backgroundColor }, style]} {...otherProps} />;
}
