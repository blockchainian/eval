import type { StyleProp, ViewStyle } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

export interface SaveButtonProps {
  title: string;
  isSaved: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SaveButton({ title, isSaved, onPress, style, testID }: SaveButtonProps) {
  return (
    <IconButton
      testID={testID}
      symbol={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      size={22}
      weight="light"
      color={isSaved ? colors.accent : colors.textSecondary}
      accessibilityLabel={
        isSaved ? `Remove ${title} from Library` : `Save ${title} to Library`
      }
      checked={isSaved}
      onPress={onPress}
      style={style}
    />
  );
}
