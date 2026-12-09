import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { TrackedPressable, type ClickTrackInput } from '@/analytics/react';
import { Icon, type MaterialIconName, type SymbolName } from '@/components/Icon';
import { useThemeColors } from '@/components/Themed';
import { buttonStyles, Type } from '@/constants/Colors';

export interface StateAction {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  /** Tracks the tap (e.g. Retry). */
  analytics?: ClickTrackInput;
}

interface StateViewProps {
  icon?: { name: SymbolName; fallback: MaterialIconName; color: string; background: string };
  title: string;
  body?: string;
  action?: StateAction;
  /** A secondary text button under the main action. */
  secondaryAction?: StateAction;
  children?: ReactNode;
}

/** Centred list state (docs/design.md §6): icon circle, title, body, optional actions. */
export function StateView({ icon, title, body, action, secondaryAction, children }: StateViewProps) {
  const c = useThemeColors();
  return (
    <View style={styles.container}>
      {icon && (
        <View style={[styles.iconCircle, { backgroundColor: icon.background }]}>
          <Icon name={icon.name} fallback={icon.fallback} size={28} color={icon.color} />
        </View>
      )}
      {children}
      <Text accessibilityRole="header" style={[Type.stateTitle, styles.center, { color: c.text }]}>
        {title}
      </Text>
      {body ? <Text style={[Type.subhead, styles.center, { color: c.textMuted }]}>{body}</Text> : null}
      {action && (
        <ActionButton
          action={action}
          style={({ pressed }) => [
            buttonStyles.compact,
            styles.action,
            { backgroundColor: c.accent, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Text style={[Type.headline, { color: c.onAccent }]}>{action.label}</Text>
        </ActionButton>
      )}
      {secondaryAction && (
        <ActionButton action={secondaryAction} style={() => styles.textButton}>
          <Text style={[Type.headline, { color: c.accent }]}>{secondaryAction.label}</Text>
        </ActionButton>
      )}
    </View>
  );
}

interface ActionButtonProps {
  action: StateAction;
  style: (state: { pressed: boolean }) => StyleProp<ViewStyle>;
  children: ReactNode;
}

/** Tracked when the action says so, a plain Pressable otherwise. */
function ActionButton({ action, style, children }: ActionButtonProps) {
  const props = {
    accessibilityRole: 'button' as const,
    accessibilityLabel: action.accessibilityLabel ?? action.label,
    onPress: action.onPress,
    style,
    children,
  };
  return action.analytics ? <TrackedPressable {...props} analytics={action.analytics} /> : <Pressable {...props} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 40,
    paddingTop: 40,
    paddingBottom: 80,
  },
  iconCircle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  center: { textAlign: 'center' },
  action: { marginTop: 16 },
  textButton: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
});
