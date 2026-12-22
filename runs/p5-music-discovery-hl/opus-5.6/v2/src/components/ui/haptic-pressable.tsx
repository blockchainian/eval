import { useState } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface HapticPressableProps extends Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> {
  style?: StyleProp<ViewStyle>;
}

/** Pressable with light haptics and a dim-and-shrink response that honors Reduced Motion. */
export function HapticPressable({
  style,
  onPress,
  accessibilityRole = 'button',
  ...pressableProps
}: HapticPressableProps) {
  const [isPressedIn, setIsPressedIn] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const handlePress = (event: GestureResponderEvent) => {
    // Haptics are unavailable on some devices; the press must still go through.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPress={handlePress}
      onPressIn={() => setIsPressedIn(true)}
      onPressOut={() => setIsPressedIn(false)}
      style={[
        style,
        {
          opacity: isPressedIn ? 0.65 : 1,
          transform: [{ scale: isPressedIn && !prefersReducedMotion ? 0.97 : 1 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: prefersReducedMotion ? 0 : 120,
        },
      ]}
    />
  );
}
