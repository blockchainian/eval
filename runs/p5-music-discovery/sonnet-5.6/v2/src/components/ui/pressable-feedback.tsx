import * as Haptics from 'expo-haptics';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface PressableFeedbackProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Pressable with a pressed dim and a light haptic on every press. */
export function PressableFeedback({
  style,
  onPress,
  accessibilityRole = 'button',
  ...pressableProps
}: PressableFeedbackProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPress={(event) => {
        // Haptics are best effort and unavailable on some devices.
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.(event);
      }}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    />
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.65,
  },
});
