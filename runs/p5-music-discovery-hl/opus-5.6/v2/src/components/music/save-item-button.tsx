import { IconButton } from '@/components/ui/icon-button';
import { useSaveLibraryItem } from '@/hooks/use-save-library-item';
import { colors } from '@/theme';

interface SaveItemButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveItemButton({ itemId, itemTitle, isSaved }: SaveItemButtonProps) {
  const saveLibraryItem = useSaveLibraryItem();

  return (
    <IconButton
      icon={isSaved ? 'saved' : 'add'}
      iconSize={17}
      color={isSaved ? colors.accent : colors.textSecondary}
      accessibilityLabel={
        isSaved ? `Remove ${itemTitle} from Library` : `Save ${itemTitle} to Library`
      }
      selected={isSaved}
      onPress={() => saveLibraryItem({ itemId, isSaved: !isSaved })}
    />
  );
}
