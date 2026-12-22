import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

export interface SaveButtonProps {
  isSaved: boolean;
  itemTitle: string;
  onPress: () => void;
  size?: number;
  testID?: string;
}

/** Circular plus that becomes a green checkmark once the item is saved. */
export function SaveButton({
  isSaved,
  itemTitle,
  onPress,
  size = 24,
  testID,
}: SaveButtonProps) {
  return (
    <IconButton
      testID={testID}
      symbol={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      color={isSaved ? colors.accent : colors.textSecondary}
      size={size}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      onPress={onPress}
    />
  );
}
