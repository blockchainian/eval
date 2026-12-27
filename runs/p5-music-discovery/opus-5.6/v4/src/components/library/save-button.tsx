import { StyleSheet } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { AddCircleIcon, SavedCircleIcon } from '@/components/ui/icons';
import { useSaveMutation } from '@/hooks/use-catalog-mutations';

export interface SaveButtonProps {
  item: { id: string; title: string; isSaved: boolean };
}

export function SaveButton({ item }: SaveButtonProps) {
  const { mutate: updateSaved } = useSaveMutation();
  const { id, title, isSaved } = item;

  return (
    <HapticPressable
      accessibilityLabel={isSaved ? `Remove ${title} from Library` : `Save ${title} to Library`}
      accessibilityState={{ selected: isSaved }}
      hitSlop={{ top: 14, bottom: 14, left: 14, right: 16 }}
      onPress={() => updateSaved({ itemId: id, isSaved: !isSaved })}
      style={styles.button}
    >
      {isSaved ? <SavedCircleIcon size={18} /> : <AddCircleIcon size={18} />}
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
  },
});
