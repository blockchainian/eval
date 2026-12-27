import { selectionAsync } from 'expo-haptics';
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

/** Pressable button with the app-wide pressed dimming and selection haptic. */
export function HapticPressable({
  accessibilityRole = 'button',
  onPress,
  style,
  ...pressableProps
}: HapticPressableProps) {
  const handlePress = (event: GestureResponderEvent) => {
    // Haptics are decorative, so an unavailable engine must not break the press.
    selectionAsync().catch(() => undefined);
    onPress?.(event);
  };

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole={accessibilityRole}
      onPress={handlePress}
      style={({ pressed }) => [style, pressed && { opacity: 0.65 }]}
    />
  );
}
