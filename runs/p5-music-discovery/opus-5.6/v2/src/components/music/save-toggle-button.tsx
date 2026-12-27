import { IconButton } from '@/components/ui/icon-button';
import { useSavedItemMutation } from '@/hooks/use-music-mutations';
import { colors } from '@/theme';

export interface SaveToggleButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveToggleButton({
  itemId,
  itemTitle,
  isSaved,
}: SaveToggleButtonProps) {
  const savedItemMutation = useSavedItemMutation();

  return (
    <IconButton
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      size={18}
      color={isSaved ? colors.accent : colors.textSecondary}
      onPress={() => savedItemMutation.mutate({ itemId, isSaved: !isSaved })}
    />
  );
}
