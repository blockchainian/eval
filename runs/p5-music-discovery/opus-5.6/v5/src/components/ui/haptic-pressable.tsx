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

export interface HapticPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Pressable button that dims, shrinks and taps back while pressed. */
export function HapticPressable({
  style,
  onPress,
  ...pressableProps
}: HapticPressableProps) {
  const [isPressed, setIsPressed] = useState(false);
  const isMotionReduced = useReducedMotion();

  const handlePress = (event: GestureResponderEvent) => {
    void Haptics.selectionAsync();
    onPress?.(event);
  };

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
          transitionDuration: isMotionReduced ? 0 : 120,
        },
      ]}
    />
  );
}
