import { SymbolView } from 'expo-symbols';
import { StyleSheet } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useSavedItem } from '@/hooks/use-saved-item';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
  iconSize?: number;
}

export function SaveButton({ itemId, itemTitle, isSaved, iconSize = 18 }: SaveButtonProps) {
  const savedItem = useSavedItem();

  return (
    <PressableFeedback
      testID={`save-button-${itemId}`}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved, busy: savedItem.isPending }}
      disabled={savedItem.isPending}
      onPress={() => {
        savedItem.mutate({ itemId, isSaved: !isSaved });
      }}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={iconSize}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
    </PressableFeedback>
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
