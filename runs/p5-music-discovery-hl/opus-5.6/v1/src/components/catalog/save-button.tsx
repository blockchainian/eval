import { IconButton } from '@/components/ui/icon-button';
import { useSetItemSaved } from '@/hooks/use-set-item-saved';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveButton({ itemId, itemTitle, isSaved }: SaveButtonProps) {
  const setItemSaved = useSetItemSaved();

  return (
    <IconButton
      testID={`save-button-${itemId}`}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      symbolSize={20}
      tintColor={isSaved ? colors.accent : colors.textSecondary}
      onPress={() => setItemSaved({ itemId, isSaved: !isSaved })}
    />
  );
}
