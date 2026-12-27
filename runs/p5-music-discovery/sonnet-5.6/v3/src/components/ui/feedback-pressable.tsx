import { useState } from 'react';
import * as Haptics from 'expo-haptics';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type FeedbackPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

/** Pressable with haptic and visual pressed feedback that respects Reduced Motion. */
export function FeedbackPressable({
  style,
  onPress,
  ...pressableProps
}: FeedbackPressableProps) {
  const isMotionReduced = useReducedMotion();
  const [isPressed, setIsPressed] = useState(false);

  function handlePress(event: GestureResponderEvent) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress?.(event);
  }

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...pressableProps}
      onPress={handlePress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        style,
        {
          opacity: isPressed ? 0.7 : 1,
          transform: [{ scale: isPressed && !isMotionReduced ? 0.97 : 1 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: 120,
        },
      ]}
    />
  );
}
