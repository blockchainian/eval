import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterChips } from '@/features/search-results/filter-chips';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  typedQuery: string;
  placeholder: string | undefined;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onCancel: () => void;
  onSelectFilter: (filter: SearchFilterKey) => void;
}

export function SearchHeader({
  typedQuery,
  placeholder,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onCancel,
  onSelectFilter,
}: SearchHeaderProps) {
  const { top } = useSafeAreaInsets();

  return (
    <View style={[styles.panel, { paddingTop: top + spacing.xs }]}>
      <View style={styles.inputRow}>
        <View style={styles.searchField}>
          <SymbolView
            name="magnifyingglass"
            size={16}
            tintColor={colors.textPrimary}
          />
          <TextInput
            testID="search-input"
            accessibilityLabel="Search"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            hitSlop={6}
            keyboardAppearance="dark"
            onChangeText={onChangeQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={typedQuery}
          />
          {typedQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={6}
              onPress={() => onChangeQuery('')}
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.dimmed,
              ]}
            >
              <SymbolView
                name="xmark"
                size={14}
                weight="semibold"
                tintColor={colors.textPrimary}
              />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          style={({ pressed }) => [
            styles.cancelButton,
            pressed && styles.dimmed,
          ]}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      <FilterChips
        filters={filters}
        activeFilter={activeFilter}
        onSelectFilter={onSelectFilter}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.searchHeader,
    paddingBottom: spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 10,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 15,
    color: colors.textPrimary,
  },
  clearButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
  },
  cancelLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  dimmed: {
    opacity: 0.6,
  },
});
