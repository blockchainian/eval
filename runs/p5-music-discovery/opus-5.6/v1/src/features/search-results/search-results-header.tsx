import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { FilterChips, type FilterChipsProps } from '@/features/search-results/filter-chips';
import { SearchField, type SearchFieldProps } from '@/features/search-results/search-field';
import { colors, layout, spacing, typography } from '@/theme';

export interface SearchResultsHeaderProps
  extends SearchFieldProps,
    FilterChipsProps {
  onCancel: () => void;
}

export function SearchResultsHeader({
  searchText,
  placeholder,
  shouldAutoFocus,
  onChangeSearchText,
  filters,
  activeFilter,
  onChangeFilter,
  onCancel,
}: SearchResultsHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.inputRow}>
        <SearchField
          searchText={searchText}
          placeholder={placeholder}
          shouldAutoFocus={shouldAutoFocus}
          onChangeSearchText={onChangeSearchText}
        />

        <FeedbackPressable onPress={onCancel} style={styles.cancelButton}>
          <Text maxFontSizeMultiplier={1.6} style={styles.cancelLabel}>
            Cancel
          </Text>
        </FeedbackPressable>
      </View>

      <FilterChips
        filters={filters}
        activeFilter={activeFilter}
        onChangeFilter={onChangeFilter}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.sm,
    backgroundColor: colors.surfaceElevated,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenGutter,
    paddingRight: spacing.xs,
  },
  cancelButton: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  cancelLabel: {
    ...typography.body,
    color: colors.textPrimary,
  },
});
