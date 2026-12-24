import { selectionAsync } from 'expo-haptics';
import { Pressable, type PressableProps } from 'react-native';

export function Button({ onPress, style, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      {...props}
      onPress={(event) => {
        void selectionAsync().catch(() => {});
        onPress?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && { opacity: 0.65 },
      ]}
    />
  );
}
