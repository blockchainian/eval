import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export interface SearchBarButtonProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchBarButton({
  placeholder,
  onPress,
}: SearchBarButtonProps) {
  return (
    <FeedbackPressable
      testID="search-bar"
      accessibilityLabel={placeholder}
      onPress={onPress}
      style={styles.bar}
    >
      <SymbolView
        name="magnifyingglass"
        size={26}
        weight="regular"
        tintColor={colors.onLight}
      />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.lg,
    paddingHorizontal: 15,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  placeholder: {
    ...typography.body,
    flex: 1,
    color: colors.onLight,
  },
});
