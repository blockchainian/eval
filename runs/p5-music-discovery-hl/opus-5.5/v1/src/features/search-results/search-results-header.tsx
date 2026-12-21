import type { RefObject } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { colors, layout, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchResultsHeaderProps {
  inputRef: RefObject<TextInputInstance | null>;
  query: string;
  placeholder: string;
  autoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onClear: () => void;
  onCancel: () => void;
  onSelectFilter: (filter: SearchFilterOption['key']) => void;
}

/**
 * Search field with clear and Cancel controls, followed by the filter chip row.
 */
export function SearchResultsHeader({
      inputRef,
      query,
      placeholder,
      autoFocus,
      filters,
      activeFilter,
      onChangeQuery,
      onClear,
      onCancel,
      onSelectFilter,
}: SearchResultsHeaderProps) {
    const insets = useSafeAreaInsets();

    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.xxs }]}>
        <View style={styles.searchRow}>
          <View style={styles.field}>
            <TextInput
              ref={inputRef}
              testID="search-input"
              accessibilityLabel="Search query"
              value={query}
              onChangeText={onChangeQuery}
              placeholder={placeholder}
              placeholderTextColor={colors.textSecondary}
              autoFocus={autoFocus}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              keyboardAppearance="dark"
              selectionColor={colors.accent}
              clearButtonMode="never"
              style={styles.input}
            />
            {query.length > 0 ? (
              <IconButton
                testID="search-clear"
                symbol="xmark"
                size={18}
                tintColor={colors.textPrimary}
                accessibilityLabel="Clear search"
                onPress={onClear}
                style={styles.clear}
              />
            ) : null}
          </View>
          <HapticPressable
            testID="search-cancel"
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={onCancel}
            style={styles.cancel}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </HapticPressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
          style={styles.chipScroller}
        >
          {filters.map((filter) => (
            <PillButton
              key={filter.key}
              testID={`filter-${filter.key}`}
              label={filter.label}
              selected={activeFilter === filter.key}
              onPress={() => onSelectFilter(filter.key)}
            />
          ))}
        </ScrollView>
      </View>
    );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.headerSurface,
    paddingBottom: spacing.xs,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenPadding,
    gap: spacing.xs,
  },
  field: {
    flex: 1,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.input,
  },
  input: {
    flex: 1,
    height: layout.minTouchTarget,
    paddingLeft: spacing.md,
    fontSize: 17,
    color: colors.textPrimary,
  },
  clear: {
    marginRight: -spacing.xs,
  },
  cancel: {
    minHeight: layout.minTouchTarget,
    paddingLeft: spacing.sm,
    paddingRight: layout.screenPadding,
    justifyContent: 'center',
  },
  cancelLabel: {
    fontSize: 16,
    color: colors.textPrimary,
  },
  chipScroller: {
    marginTop: spacing.sm - 2,
  },
  chips: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
});
