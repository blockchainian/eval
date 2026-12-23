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

export interface PressableFeedbackProps extends Omit<PressableProps, 'style'> {
  haptic?: 'selection' | 'impact';
  style?: StyleProp<ViewStyle>;
}

/** Pressable that dims and shrinks while held, with an optional haptic tap. */
export function PressableFeedback({
  haptic,
  style,
  onPress,
  onPressIn,
  onPressOut,
  accessibilityRole = 'button',
  ...pressableProps
}: PressableFeedbackProps) {
  const [isHeld, setIsHeld] = useState(false);
  const isReducedMotion = useReducedMotion();

  return (
    <AnimatedPressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPressIn={(event) => {
        setIsHeld(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setIsHeld(false);
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic === 'selection') {
          void Haptics.selectionAsync();
        } else if (haptic === 'impact') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        onPress?.(event);
      }}
      style={[
        style,
        {
          opacity: isHeld ? 0.7 : 1,
          transform: [{ scale: isHeld && !isReducedMotion ? 0.97 : 1 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: isReducedMotion ? 0 : 120,
        },
      ]}
    />
  );
}
