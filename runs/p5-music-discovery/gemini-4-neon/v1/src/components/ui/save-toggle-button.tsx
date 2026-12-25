import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors } from '@/theme';

export interface SaveToggleButtonProps {
  isSaved: boolean;
  itemTitle: string;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}

export function SaveToggleButton({
  isSaved,
  itemTitle,
  disabled = false,
  onPress,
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
      accessibilityRole="button"
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved, disabled }}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      onPress={handlePress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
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
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
