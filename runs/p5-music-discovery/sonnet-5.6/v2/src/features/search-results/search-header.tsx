import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  searchText: string;
  searchFilter: SearchFilterKey;
  filterOptions: SearchFilterOption[];
  shouldAutoFocus: boolean;
  onChangeSearchText: (searchText: string) => void;
  onChangeSearchFilter: (searchFilter: SearchFilterKey) => void;
}

export function SearchHeader({
  searchText,
  searchFilter,
  filterOptions,
  shouldAutoFocus,
  onChangeSearchText,
  onChangeSearchFilter,
}: SearchHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      {/* Search field */}
      <View style={styles.searchBar}>
        <View style={styles.searchField}>
          <TextInput
            accessibilityLabel="Search query"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            hitSlop={6}
            keyboardAppearance="dark"
            onChangeText={onChangeSearchText}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.searchInput}
            value={searchText}
          />
          {searchText === '' ? null : (
            <PressableFeedback
              accessibilityLabel="Clear search"
              hitSlop={6}
              onPress={() => {
                onChangeSearchText('');
              }}
              style={styles.clearButton}
            >
              <SymbolView
                name="xmark"
                size={15}
                tintColor={colors.textSecondary}
              />
            </PressableFeedback>
          )}
        </View>
        <PressableFeedback
          hitSlop={12}
          onPress={() => {
            router.dismissTo('/search');
          }}
          style={styles.cancelButton}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </PressableFeedback>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        {filterOptions.map(({ key, label }) => {
          const isSelected = key === searchFilter;

          return (
            <PressableFeedback
              key={key}
              accessibilityState={{ selected: isSelected }}
              hitSlop={{ top: 7, bottom: 7, left: 3, right: 3 }}
              onPress={() => {
                onChangeSearchFilter(isSelected ? 'all' : key);
              }}
              style={[styles.chip, isSelected && styles.selectedChip]}
            >
              <Text
                style={[
                  styles.chipLabel,
                  isSelected && styles.selectedChipLabel,
                ]}
              >
                {label}
              </Text>
            </PressableFeedback>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.searchHeader,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    gap: 14,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 11,
    paddingVertical: 5,
    color: colors.textPrimary,
    fontSize: 16,
  },
  clearButton: {
    width: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 32,
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  chipRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: 17,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 31,
    minWidth: 69,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chip,
  },
  selectedChip: {
    backgroundColor: colors.accent,
  },
  chipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  selectedChipLabel: {
    color: colors.background,
  },
});
