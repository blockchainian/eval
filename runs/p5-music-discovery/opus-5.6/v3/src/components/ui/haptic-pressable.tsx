import * as Haptics from 'expo-haptics';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface HapticPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

export function HapticPressable({
  style,
  onPress,
  ...pressableProps
}: HapticPressableProps) {
  function handlePress(event: GestureResponderEvent) {
    void Haptics.selectionAsync();
    onPress?.(event);
  }

  return (
    <Pressable
      accessibilityRole="button"
      {...pressableProps}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    />
  );
}
