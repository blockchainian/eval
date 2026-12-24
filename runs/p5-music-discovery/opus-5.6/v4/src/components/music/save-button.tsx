import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

export interface SaveButtonProps {
  title: string;
  isSaved: boolean;
  onToggleSave: () => void;
  testID?: string;
}

export function SaveButton({
  title,
  isSaved,
  onToggleSave,
  testID,
}: SaveButtonProps) {
  return (
    <IconButton
      testID={testID}
      symbolName={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      tintColor={isSaved ? colors.accent : colors.textSecondary}
      accessibilityLabel={
        isSaved
          ? `Remove ${title} from Your Library`
          : `Save ${title} to Your Library`
      }
      accessibilityState={{ selected: isSaved }}
      onPress={onToggleSave}
    />
  );
}
