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

/** Button that dims, shrinks slightly and ticks when pressed. */
export function HapticPressable({
  style,
  onPress,
  onPressIn,
  onPressOut,
  ...pressableProps
}: HapticPressableProps) {
  const [isPressed, setIsPressed] = useState(false);
  const reduceMotion = useReducedMotion();

  function handlePressIn(event: GestureResponderEvent) {
    setIsPressed(true);
    onPressIn?.(event);
  }

  function handlePressOut(event: GestureResponderEvent) {
    setIsPressed(false);
    onPressOut?.(event);
  }

  function handlePress(event: GestureResponderEvent) {
    void Haptics.selectionAsync();
    onPress?.(event);
  }

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...pressableProps}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={[
        style,
        {
          opacity: isPressed ? 0.7 : 1,
          transform: [{ scale: isPressed && !reduceMotion ? 0.97 : 1 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: reduceMotion ? 0 : 120,
        },
      ]}
    />
  );
}
