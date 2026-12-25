import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface HapticPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

export function HapticPressable({ style, onPress, ...props }: HapticPressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        // Haptics are best effort and unavailable on some hosts.
        Haptics.selectionAsync()?.catch(() => {});
        onPress?.(event);
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}
    />
  );
}
