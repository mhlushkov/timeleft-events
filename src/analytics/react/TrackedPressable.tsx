import { Pressable, type GestureResponderEvent, type PressableProps } from 'react-native';

import type { ClickEventName, TrackInput } from '../core';
import { useTrack } from './AnalyticsProvider';

/** A `track` input for any click event, discriminated by `name` (so props are checked per event). */
export type ClickTrackInput = { [N in ClickEventName]: TrackInput<N> }[ClickEventName];

export type TrackedPressableProps = Omit<PressableProps, 'accessibilityRole' | 'accessibilityLabel'> & {
  /** Required: a pressable we ship is a pressable we measure. */
  analytics: ClickTrackInput;
  accessibilityRole: NonNullable<PressableProps['accessibilityRole']>;
  accessibilityLabel: string;
};

/** `Pressable` that tracks its click before running `onPress`. Does not compile without a click name and element id. */
export function TrackedPressable({ analytics, onPress, ...rest }: TrackedPressableProps) {
  const track = useTrack();
  const handlePress = (event: GestureResponderEvent) => {
    track(analytics);
    onPress?.(event);
  };
  return <Pressable {...rest} onPress={handlePress} />;
}
