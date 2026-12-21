import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type HapticFeedback = 'selection' | 'impact' | 'none';

export interface HapticPressableProps extends Omit<PressableProps, 'style' | 'children'> {
  haptic?: HapticFeedback;
  pressedOpacity?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

function triggerHaptic(feedback: HapticFeedback): void {
  if (feedback === 'selection') {
    void Haptics.selectionAsync().catch(() => undefined);
  } else if (feedback === 'impact') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }
}

/**
 * Pressable with pressed-state dimming and haptic feedback on press.
 */
export function HapticPressable({
  haptic = 'selection',
  pressedOpacity = 0.6,
  style,
  onPress,
  children,
  ...rest
}: HapticPressableProps) {
  function handlePress(event: GestureResponderEvent) {
    triggerHaptic(haptic);
    onPress?.(event);
  }

  return (
    <Pressable
      {...rest}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && { opacity: pressedOpacity }]}
    >
      {children}
    </Pressable>
  );
}
