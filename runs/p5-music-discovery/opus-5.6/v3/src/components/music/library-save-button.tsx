import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useLibrarySave } from '@/hooks/use-library-save';
import { colors } from '@/theme';

interface LibrarySaveButtonProps {
  itemId: string;
  itemName: string;
  isSaved: boolean;
}

export function LibrarySaveButton({
  itemId,
  itemName,
  isSaved,
}: LibrarySaveButtonProps) {
  const { setLibrarySaved } = useLibrarySave();

  return (
    <PressableFeedback
      accessibilityLabel={
        isSaved
          ? `Remove ${itemName} from Your Library`
          : `Save ${itemName} to Your Library`
      }
      accessibilityState={{ selected: isSaved }}
      haptic="impact"
      onPress={() => {
        setLibrarySaved({ itemId, saved: !isSaved });
      }}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={24}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
