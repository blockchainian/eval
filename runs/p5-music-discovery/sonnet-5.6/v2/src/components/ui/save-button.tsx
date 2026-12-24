import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemTitle: string;
  isSaved: boolean;
  onPress: () => void;
}

export function SaveButton({ itemTitle, isSaved, onPress }: SaveButtonProps) {
  return (
    <HapticPressable
      haptic
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      onPress={onPress}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={24}
      />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
