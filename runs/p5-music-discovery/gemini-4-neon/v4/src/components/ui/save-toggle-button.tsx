import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors } from '@/theme';

export interface SaveToggleButtonProps {
  isSaved: boolean;
  itemTitle: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function SaveToggleButton({
  isSaved,
  itemTitle,
  onPress,
  disabled = false,
  testID,
}: SaveToggleButtonProps) {
  const handlePress = () => {
    triggerSelectionHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={handlePress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved, disabled }}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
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
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.7,
  },
});
