import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps } from 'react-native';

export function Action({ style, onPress, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        void Haptics.selectionAsync().catch(() => {});
        onPress?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && { opacity: 0.65 },
      ]}
    />
  );
}
