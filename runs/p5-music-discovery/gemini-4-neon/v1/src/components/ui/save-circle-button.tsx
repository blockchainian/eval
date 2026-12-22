import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerImpactHaptic } from '@/lib/haptics';
import { colors } from '@/theme';

export interface SaveCircleButtonProps {
  isSaved: boolean;
  onPress: () => void;
  itemTitle?: string;
  disabled?: boolean;
  testID?: string;
}

export function SaveCircleButton({
  isSaved,
  onPress,
  itemTitle,
  disabled = false,
  testID,
}: SaveCircleButtonProps) {
  const actionLabel = isSaved ? 'Remove from Library' : 'Save to Library';
  const accessibilityLabel = itemTitle
    ? `${actionLabel}: ${itemTitle}`
    : actionLabel;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSaved, disabled }}
      hitSlop={10}
      onPress={() => {
        triggerImpactHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={24}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
});
