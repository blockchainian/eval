import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useSaveItem } from '@/lib/api/music-queries';
import { colors } from '@/theme';

export interface SaveItemButtonProps {
  itemId: string;
  itemTitle: string;
  isSaved: boolean;
}

export function SaveItemButton({
  itemId,
  itemTitle,
  isSaved,
}: SaveItemButtonProps) {
  const saveItem = useSaveItem();

  return (
    <HapticPressable
      testID={`save-${itemId}`}
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from Library`
          : `Save ${itemTitle} to Library`
      }
      accessibilityState={{ selected: isSaved }}
      hitSlop={13}
      onPress={() => saveItem.mutate({ itemId, isSaved: !isSaved })}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={20}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
    </HapticPressable>
  );
}
