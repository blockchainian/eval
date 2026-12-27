import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type ActionButtonProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({ style, onPress, ...props }: ActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      {...props}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
      onPress={(event) => {
        void Haptics.selectionAsync().catch(() => {});
        onPress?.(event);
      }}
    />
  );
}
