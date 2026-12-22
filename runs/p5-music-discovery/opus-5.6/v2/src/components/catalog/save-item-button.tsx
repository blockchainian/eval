import { IconButton } from '@/components/ui/icon-button';
import { useToggleSavedItem } from '@/hooks/use-toggle-saved-item';
import { colors } from '@/theme';

export interface SaveItemButtonProps {
  itemId: string;
  itemLabel: string;
  isSaved: boolean;
}

export function SaveItemButton({
  itemId,
  itemLabel,
  isSaved,
}: SaveItemButtonProps) {
  const toggleSavedItem = useToggleSavedItem();

  return (
    <IconButton
      symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      size={24}
      tintColor={isSaved ? colors.accent : colors.textSecondary}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemLabel} from library`
          : `Save ${itemLabel} to library`
      }
      accessibilityState={{ selected: isSaved }}
      onPress={() => toggleSavedItem({ itemId, isSaved })}
    />
  );
}
