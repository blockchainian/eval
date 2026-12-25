import { useState } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Pressable that dims and shrinks slightly; it only dims under Reduced Motion. */
export function PressableScale({
  style,
  onPressIn,
  onPressOut,
  ...pressableProps
}: PressableScaleProps) {
  const [isPressedIn, setIsPressedIn] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const pressedScale = prefersReducedMotion ? 1 : 0.97;

  return (
    <AnimatedPressable
      {...pressableProps}
      onPressIn={(event) => {
        setIsPressedIn(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setIsPressedIn(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        {
          opacity: isPressedIn ? 0.7 : 1,
          transform: [{ scale: isPressedIn ? pressedScale : 1 }],
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: prefersReducedMotion ? 0 : 120,
        },
      ]}
    />
  );
}
