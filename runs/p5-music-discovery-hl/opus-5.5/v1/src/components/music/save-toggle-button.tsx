import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

export interface SaveToggleButtonProps {
  itemTitle: string;
  isSaved: boolean;
  onPress: () => void;
  testID?: string;
}

/**
 * The ⊕ control: an outlined plus when unsaved, a green checkmark when saved.
 */
export function SaveToggleButton({ itemTitle, isSaved, onPress, testID }: SaveToggleButtonProps) {
  return (
    <IconButton
      testID={testID}
      symbol={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      tintColor={isSaved ? colors.accent : colors.textSecondary}
      size={24}
      haptic="impact"
      accessibilityLabel={
        isSaved ? `Remove ${itemTitle} from Library` : `Save ${itemTitle} to Library`
      }
      accessibilityRole="togglebutton"
      accessibilityState={{ checked: isSaved }}
      onPress={onPress}
    />
  );
}
