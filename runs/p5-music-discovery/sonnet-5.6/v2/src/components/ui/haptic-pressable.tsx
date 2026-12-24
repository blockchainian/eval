import * as Haptics from 'expo-haptics';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export interface HapticPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Set on key actions to add a light impact on press. */
  haptic?: boolean;
}

export function HapticPressable({
  style,
  haptic = false,
  onPress,
  accessibilityRole = 'button',
  ...pressableProps
}: HapticPressableProps) {
  const isMotionReduced = useReducedMotion();

  function handlePress(event: GestureResponderEvent) {
    if (haptic) {
      // Haptics are best-effort feedback; a failure must not block the action.
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress?.(event);
  }

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPress={handlePress}
      style={({ pressed }) => [
        style,
        pressed && { opacity: 0.7 },
        pressed && !isMotionReduced && { transform: [{ scale: 0.97 }] },
      ]}
    />
  );
}
