import { Pressable, StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/lib/ui/native-actions';
import { colors, layout } from '@/theme';

export interface SaveToggleButtonProps {
  isSaved: boolean;
  itemTitle: string;
  onPress: () => void;
  size?: number;
  disabled?: boolean;
  testID?: string;
}

export function SaveToggleButton({
  isSaved,
  itemTitle,
  onPress,
  size = 22,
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
        size={size}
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
  buttonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.94 }],
  },
});
