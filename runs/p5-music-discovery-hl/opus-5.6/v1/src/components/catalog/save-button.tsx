import { StyleSheet } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { useSaveItem } from '@/hooks/use-catalog-mutations';
import { colors } from '@/theme';

export interface SaveButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveButton({ itemId, itemTitle, isSaved }: SaveButtonProps) {
  const saveItem = useSaveItem();

  return (
    <HapticPressable
      testID={`save-${itemId}`}
      accessibilityLabel={
        isSaved ? `Remove ${itemTitle} from Library` : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      onPress={() => saveItem.mutate({ itemId, isSaved: !isSaved })}
      style={styles.button}
    >
      <Icon
        name={isSaved ? 'saved' : 'save'}
        size={18}
        color={isSaved ? colors.accent : colors.textSecondary}
      />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -13,
  },
});
