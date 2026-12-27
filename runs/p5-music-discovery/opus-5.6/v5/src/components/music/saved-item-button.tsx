import { StyleSheet, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { useSavedItem } from '@/hooks/use-saved-item';
import { colors, layout } from '@/theme';

const SYMBOL_SIZE = 20;

export interface SavedItemButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SavedItemButton({
  itemId,
  itemTitle,
  isSaved,
}: SavedItemButtonProps) {
  const { setItemSaved } = useSavedItem(itemId);

  return (
    <View style={styles.alignedGlyph}>
      <IconButton
        testID={`saved-item-button-${itemId}`}
        symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        symbolSize={SYMBOL_SIZE}
        color={isSaved ? colors.accent : colors.textSecondary}
        accessibilityLabel={
          isSaved
            ? `Remove ${itemTitle} from Library`
            : `Save ${itemTitle} to Library`
        }
        accessibilityState={{ selected: isSaved }}
        onPress={() => setItemSaved(!isSaved)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Lines up the visible glyph, not its larger touch target, with the row edge.
  alignedGlyph: {
    marginRight: (SYMBOL_SIZE - layout.minTouchTarget) / 2,
  },
});
