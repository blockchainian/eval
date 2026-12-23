import { type ReactNode, useState } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableCardProps {
  accessibilityLabel: string;
  onPress: () => void;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** Dims and slightly shrinks while pressed; only dims under Reduced Motion. */
export function PressableCard({
  accessibilityLabel,
  onPress,
  style,
  children,
}: PressableCardProps) {
  const isReducedMotion = useReducedMotion();
  const [isPressed, setIsPressed] = useState(false);
  const pressedScale = isReducedMotion ? 1 : 0.97;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        style,
        {
          transitionProperty: ['opacity', 'transform'],
          transitionDuration: 120,
          transitionTimingFunction: 'ease-out',
          opacity: isPressed ? 0.8 : 1,
          transform: [{ scale: isPressed ? pressedScale : 1 }],
        },
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}
