import * as Haptics from 'expo-haptics';
import {
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface FeedbackPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/**
 * Pressable that dims while pressed and ticks the haptic engine.
 * The feedback involves no movement, so it also suits Reduced Motion.
 */
export function FeedbackPressable({
  style,
  onPress,
  ...pressableProps
}: FeedbackPressableProps) {
  function handlePress(event: GestureResponderEvent) {
    void Haptics.selectionAsync();
    onPress?.(event);
  }

  return (
    <Pressable
      accessibilityRole="button"
      {...pressableProps}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    />
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.7,
  },
});
