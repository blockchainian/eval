import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemTitle: string;
  isSaved: boolean;
  onToggleSaved: () => void;
}

export function SaveButton({
  itemTitle,
  isSaved,
  onToggleSaved,
}: SaveButtonProps) {
  return (
    <IconButton
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      hapticFeedback="impact"
      onPress={onToggleSaved}
      symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      tintColor={isSaved ? colors.accent : colors.textSecondary}
    />
  );
}
