import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { SearchFilterChips } from '@/features/search-results/search-filter-chips';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchResultsHeaderProps {
  query: string;
  shouldFocusQuery: boolean;
  filterOptions: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onClearQuery: () => void;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchResultsHeader({
  query,
  shouldFocusQuery,
  filterOptions,
  activeFilter,
  onChangeQuery,
  onClearQuery,
  onChangeFilter,
}: SearchResultsHeaderProps) {
  const { top } = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: top + spacing.xs }]}>
      <View style={styles.queryRow}>
        <View style={styles.searchField}>
          <SymbolView
            name="magnifyingglass"
            size={16}
            tintColor={colors.textPrimary}
          />

          <TextInput
            accessibilityLabel="Search query"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldFocusQuery}
            hitSlop={{ top: 6, bottom: 6, left: 30 }}
            keyboardAppearance="dark"
            maxFontSizeMultiplier={1.6}
            onChangeText={onChangeQuery}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.queryInput}
            value={query}
          />

          {query.length > 0 ? (
            <PressableFeedback
              accessibilityLabel="Clear search"
              haptic="selection"
              hitSlop={6}
              onPress={onClearQuery}
              style={styles.clearButton}
            >
              <SymbolView
                name="xmark"
                size={14}
                tintColor={colors.textPrimary}
                weight="semibold"
              />
            </PressableFeedback>
          ) : null}
        </View>

        <PressableFeedback
          accessibilityLabel="Cancel"
          onPress={() => {
            router.dismissTo('/search');
          }}
          style={styles.cancelButton}
        >
          <Text maxFontSizeMultiplier={1.6} style={styles.cancelLabel}>
            Cancel
          </Text>
        </PressableFeedback>
      </View>

      <SearchFilterChips
        filterOptions={filterOptions}
        activeFilter={activeFilter}
        onChangeFilter={onChangeFilter}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.resultsHeader,
    paddingBottom: 6,
  },
  queryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  queryInput: {
    flex: 1,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  clearButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
});
