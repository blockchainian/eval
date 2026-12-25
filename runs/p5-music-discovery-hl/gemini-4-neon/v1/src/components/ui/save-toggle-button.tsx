import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useReducedMotionPreference } from '@/hooks/use-reduced-motion';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors } from '@/theme';

interface SaveToggleButtonProps {
  isSaved: boolean;
  onPress: () => void;
  itemTitle: string;
  disabled?: boolean;
  testID?: string;
}

export function SaveToggleButton({
  isSaved,
  onPress,
  itemTitle,
  disabled = false,
  testID,
}: SaveToggleButtonProps) {
  const reducedMotion = useReducedMotionPreference();

  function handlePress() {
    triggerLightHaptic();
    onPress();
  }

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved, disabled }}
      style={({ pressed }) => [
        styles.button,
        disabled && styles.disabled,
        pressed && !reducedMotion && styles.pressed,
      ]}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={22}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.9 }],
  },
});
