import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { colors, layout } from '@/theme';

export interface OverflowMenuButtonProps {
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
  tintColor?: string;
}

export function OverflowMenuButton({
  accessibilityLabel,
  onPress,
  testID,
  tintColor = colors.textSecondary,
}: OverflowMenuButtonProps) {
  const handlePress = () => {
    triggerSelectionHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={handlePress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView name="ellipsis" size={18} tintColor={tintColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
});
