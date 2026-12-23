import { StyleSheet } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import {
  showNativeActionMenu,
  type NativeMenuAction,
} from '@/lib/native-action-menu';
import { colors } from '@/theme';

interface OverflowMenuButtonProps {
  subjectName: string;
  menuActions: NativeMenuAction[];
}

export function OverflowMenuButton({
  subjectName,
  menuActions,
}: OverflowMenuButtonProps) {
  return (
    <PressableFeedback
      accessibilityLabel={`More options for ${subjectName}`}
      haptic="selection"
      onPress={() => {
        showNativeActionMenu(subjectName, menuActions);
      }}
      style={styles.button}
    >
      <SymbolView name="ellipsis" size={20} tintColor={colors.textSecondary} />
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
