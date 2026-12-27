import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useSaveItem } from '@/hooks/use-save-item';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

/** Circled plus that turns into a green checkmark once the item is saved. */
export function SaveButton({ itemId, itemTitle, isSaved }: SaveButtonProps) {
  const saveItem = useSaveItem();

  return (
    <FeedbackPressable
      testID={`save-${itemId}`}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved, busy: saveItem.isPending }}
      disabled={saveItem.isPending}
      onPress={() => saveItem.mutate({ itemId, saved: !isSaved })}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={21}
      />
    </FeedbackPressable>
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
