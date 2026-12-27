import { selectionAsync } from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type MusicButtonProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

export function MusicButton({ style, onPress, ...props }: MusicButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        void selectionAsync().catch(() => {});
        onPress?.(event);
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.65 }]}
    />
  );
}
