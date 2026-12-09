// Design tokens (docs/design.md §1). System font only.
// All text/background pairs meet WCAG AA (4.5:1 body, 3:1 large/UI).

import { StyleSheet, type TextStyle } from 'react-native';

const light = {
  background: '#F7F5F2',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEBE6',
  pressed: '#F2EEE9',
  track: '#ECE6DF',
  text: '#1B1714',
  textMuted: '#6B625A',
  border: '#E6E0D9',
  borderStrong: '#D6CEC5',
  accent: '#C8431A',
  onAccent: '#FFFFFF',
  selectedFill: '#1B1714',
  onSelected: '#FFFFFF',
  onSelectedMuted: '#D9D1C8',
  live: '#0F7B53',
  liveDotOnSelected: '#4CC38A',
  liveSoft: '#DDF3E8',
  almostFull: '#9A5B00',
  almostFullBar: '#C47A04',
  warnSoft: '#FCEFD6',
  warnText: '#6E4100',
  full: '#3B342F',
  barNeutral: '#7A6F66',
  cancelled: '#B42318',
  cancelledSoft: '#FDE4E1',
  past: '#6B625A',
  pastSoft: '#EFEBE6',
  overlay: 'rgba(20,18,16,0.42)',
};

export type ThemeColors = typeof light;

const dark: ThemeColors = {
  background: '#141210',
  surface: '#1E1B18',
  surfaceAlt: '#2A2622',
  pressed: '#26221F',
  track: '#332E29',
  text: '#F4EFE9',
  textMuted: '#ADA399',
  border: '#34302B',
  borderStrong: '#4A433D',
  accent: '#F0703F',
  onAccent: '#1B0E08',
  selectedFill: '#F4EFE9',
  onSelected: '#141210',
  onSelectedMuted: '#4A423C',
  live: '#4CC38A',
  liveDotOnSelected: '#0F7B53',
  liveSoft: '#173A2A',
  almostFull: '#F2B33D',
  almostFullBar: '#E0A030',
  warnSoft: '#3A2C10',
  warnText: '#F2B33D',
  full: '#D9D1C8',
  barNeutral: '#958A80',
  cancelled: '#FF8A80',
  cancelledSoft: '#3D1C19',
  past: '#ADA399',
  pastSoft: '#2A2622',
  overlay: 'rgba(0,0,0,0.6)',
};

export const Colors = { light, dark };

/** Event types with their own colour and icon. Anything else renders as `other`. */
export type TypeKey = 'dinner' | 'drink' | 'run' | 'brunch' | 'other';

export interface TypeColor {
  /** icon, label and stub text */
  fg: string;
  /** stub and icon-tile background */
  tile: string;
}

export const TypeColors: Record<'light' | 'dark', Record<TypeKey, TypeColor>> = {
  light: {
    dinner: { fg: '#B3401A', tile: '#FCE7DE' },
    drink: { fg: '#7A3E9D', tile: '#F2E7F8' },
    run: { fg: '#0B6E77', tile: '#DCF0F1' },
    brunch: { fg: '#805A00', tile: '#FAEDC6' },
    other: { fg: '#56616B', tile: '#E8ECEF' },
  },
  dark: {
    dinner: { fg: '#FF9466', tile: '#3B2117' },
    drink: { fg: '#D4A8F0', tile: '#2F2238' },
    run: { fg: '#5ED0D8', tile: '#122F31' },
    brunch: { fg: '#EDC662', tile: '#342A10' },
    other: { fg: '#B4BEC8', tile: '#262A2E' },
  },
};

export const Space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40 } as const;
export const Radius = { xs: 6, sm: 10, md: 12, lg: 14, card: 16, sheet: 20, pill: 999 } as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

export const Type = StyleSheet.create({
  display: { fontSize: 56, lineHeight: 60, fontWeight: '800', letterSpacing: -1, fontVariant: tabular },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  stateTitle: { fontSize: 20, lineHeight: 24, fontWeight: '700' },
  cardTime: { fontSize: 20, lineHeight: 24, fontWeight: '700', fontVariant: tabular },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  chip: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 16, fontWeight: '500' },
  tag: { fontSize: 13, lineHeight: 16, fontWeight: '600' },
  badge: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  stubDay: { fontSize: 26, lineHeight: 30, fontWeight: '800', fontVariant: tabular },
  stubLabel: { fontSize: 11, lineHeight: 13, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  tabular: { fontVariant: tabular },
});

export const Layout = {
  cardHeight: 104,
  cardGap: 10,
  hairline: StyleSheet.hairlineWidth,
  minTouch: 44,
  hitSlop: 4,
  rippleColor: 'rgba(27,23,20,0.08)',
} as const;

/** Raised selected segment in a segmented control (the only shadow in the app; none in the list). */
export const segmentShadow = StyleSheet.create({
  raised: {
    shadowColor: '#1B1714',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 1,
  },
}).raised;

export const buttonStyles = StyleSheet.create({
  primary: { height: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: Space.xs },
  compact: { height: 44, paddingHorizontal: 28, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
});
