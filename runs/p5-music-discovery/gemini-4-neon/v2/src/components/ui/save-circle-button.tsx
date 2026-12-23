import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useReducedMotion } from 'react-native-reanimated';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { colors, layout } from '@/theme';

export interface SaveCircleButtonProps {
  isSaved: boolean;
  itemTitle: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function SaveCircleButton({
  isSaved,
  itemTitle,
  onPress,
  disabled = false,
  testID,
}: SaveCircleButtonProps) {
  const reducedMotion = useReducedMotion();
  const accessibilityLabel = isSaved
    ? `Remove ${itemTitle} from Library`
    : `Save ${itemTitle} to Library`;

  const handlePress = () => {
    triggerSelectionHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSaved, disabled }}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        pressed && !reducedMotion && styles.pressedScale,
      ]}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={22}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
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
    opacity: 0.72,
  },
  pressedScale: {
    transform: [{ scale: 0.92 }],
  },
});
