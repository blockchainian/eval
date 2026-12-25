import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useSaveItem } from '@/hooks/use-save-item';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveButton({ itemId, itemTitle, isSaved }: SaveButtonProps) {
  const saveItem = useSaveItem();

  return (
    <HapticPressable
      accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${itemTitle}`}
      accessibilityState={{ selected: isSaved, busy: saveItem.isPending }}
      disabled={saveItem.isPending}
      onPress={() => saveItem.mutate({ itemId, saved: !isSaved })}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={23}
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
