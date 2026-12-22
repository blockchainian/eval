import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, layout } from '@/theme';

export interface SaveCircleButtonProps {
  itemTitle: string;
  isSaved: boolean;
  disabled?: boolean;
  onToggleSave: () => void;
  testID?: string;
}

export function SaveCircleButton({
  itemTitle,
  isSaved,
  disabled = false,
  onToggleSave,
  testID,
}: SaveCircleButtonProps) {
  const accessibilityLabel = isSaved
    ? `Remove ${itemTitle} from Library`
    : `Save ${itemTitle} to Library`;

  function handlePress() {
    triggerSelectionHaptic();
    onToggleSave();
  }

  return (
    <PressableScale
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSaved, disabled }}
      onPress={handlePress}
      style={styles.button}
      activeScale={0.9}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={22}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
