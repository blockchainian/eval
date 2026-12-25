import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type TouchButtonProps = Omit<PressableProps, 'onPress' | 'style'> & {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function TouchButton({ onPress, style, ...props }: TouchButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={() => {
        onPress();
        void Haptics.selectionAsync().catch(() => {});
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}
    />
  );
}
