import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';

export interface HapticPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Button that dims while pressed and gives selection haptics. */
export function HapticPressable({ style, onPress, ...pressableProps }: HapticPressableProps) {
  const handlePress = (event: GestureResponderEvent) => {
    void Haptics.selectionAsync();
    onPress?.(event);
  };

  return (
    <Pressable
      accessibilityRole="button"
      {...pressableProps}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
    />
  );
}
