import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { radius, spacing } from '@/theme';

const ENTRY_BAR_BACKGROUND = '#FFFFFF';
const ENTRY_BAR_FOREGROUND = '#000000';

interface SearchEntryBarProps {
  placeholder: string;
  onPress: () => void;
}

/** Button styled as a search field; typing happens on the results screen. */
export function SearchEntryBar({ placeholder, onPress }: SearchEntryBarProps) {
  return (
    <PressableFeedback
      accessibilityLabel={placeholder}
      haptic="selection"
      onPress={onPress}
      style={styles.entryBar}
    >
      <SymbolView
        name="magnifyingglass"
        size={22}
        tintColor={ENTRY_BAR_FOREGROUND}
        weight="semibold"
      />

      <Text style={styles.placeholder}>{placeholder}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  entryBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: ENTRY_BAR_BACKGROUND,
  },
  placeholder: {
    flex: 1,
    color: ENTRY_BAR_FOREGROUND,
    fontSize: 16,
    fontWeight: '500',
  },
});
