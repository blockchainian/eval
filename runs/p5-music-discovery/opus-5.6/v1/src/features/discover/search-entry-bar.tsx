import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, radius, spacing } from '@/theme';

export interface SearchEntryBarProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchEntryBar({ placeholder, onPress }: SearchEntryBarProps) {
  return (
    <FeedbackPressable
      accessibilityLabel={placeholder}
      accessibilityHint="Opens search"
      hapticFeedback="selection"
      onPress={onPress}
      style={styles.searchBar}
    >
      <SymbolView
        name="magnifyingglass"
        size={22}
        weight="semibold"
        tintColor={colors.textOnLight}
      />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  placeholder: {
    flex: 1,
    color: colors.textOnLight,
    fontSize: 16,
    fontWeight: '500',
  },
});
