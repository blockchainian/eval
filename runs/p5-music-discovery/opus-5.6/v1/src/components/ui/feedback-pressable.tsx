import { useState } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface FeedbackPressableProps
  extends Omit<PressableProps, 'style' | 'onPress' | 'onPressIn' | 'onPressOut'> {
  onPress: () => void;
  hapticFeedback?: 'none' | 'selection' | 'impact';
  style?: StyleProp<ViewStyle>;
}

export function FeedbackPressable({
  onPress,
  hapticFeedback = 'none',
  style,
  accessibilityRole = 'button',
  ...pressableProps
}: FeedbackPressableProps) {
  const [isPressed, setIsPressed] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  function handlePress() {
    if (hapticFeedback === 'selection') {
      void Haptics.selectionAsync();
    }
    if (hapticFeedback === 'impact') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  }

  const pressedScale = isPressed && !prefersReducedMotion ? 0.97 : 1;

  return (
    <AnimatedPressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPress={handlePress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        style,
        {
          opacity: isPressed ? 0.7 : 1,
          transform: [{ scale: pressedScale }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: prefersReducedMotion ? 0 : 120,
        },
      ]}
    />
  );
}
