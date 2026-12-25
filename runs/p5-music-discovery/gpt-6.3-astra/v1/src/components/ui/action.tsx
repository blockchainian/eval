import { selectionAsync } from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type ActionProps = Omit<PressableProps, 'style' | 'onPress'> & {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function Action({ label, onPress, style, disabled, accessibilityState, ...props }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      {...props}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}
      onPress={() => {
        void selectionAsync().catch(() => {});
        onPress();
      }}
    />
  );
}
