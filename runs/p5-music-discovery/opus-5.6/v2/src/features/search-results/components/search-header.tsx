import { SymbolView } from 'expo-symbols';
import { type ComponentRef, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { FilterChip } from '@/features/search-results/components/filter-chip';
import { colors, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  typedQuery: string;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onToggleFilter: (filter: SearchFilterOption['key']) => void;
  onCancel: () => void;
}

export function SearchHeader({
  typedQuery,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onToggleFilter,
  onCancel,
}: SearchHeaderProps) {
  const { top } = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  function clearQuery() {
    onChangeQuery('');
    inputRef.current?.focus();
  }

  return (
    <View style={[styles.header, { paddingTop: top + spacing.sm }]}>
      <View style={styles.inputRow}>
        <View style={styles.searchField}>
          <SymbolView
            name="magnifyingglass"
            size={16}
            weight="semibold"
            tintColor={colors.textPrimary}
          />
          <TextInput
            ref={inputRef}
            accessibilityLabel="Search query"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            hitSlop={6}
            keyboardAppearance="dark"
            onChangeText={onChangeQuery}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={typedQuery}
          />
          {typedQuery !== '' && (
            <IconButton
              symbolName="xmark"
              size={16}
              weight="semibold"
              tintColor={colors.textPrimary}
              accessibilityLabel="Clear search"
              onPress={clearQuery}
            />
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          hitSlop={{ top: 14, bottom: 14, left: 4, right: spacing.lg }}
          onPress={onCancel}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {filters.map((filter) => (
          <FilterChip
            key={filter.key}
            label={filter.label}
            isActive={filter.key === activeFilter}
            onPress={() => onToggleFilter(filter.key)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.searchHeader,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  input: {
    ...typography.body,
    flex: 1,
    paddingVertical: 0,
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.5,
  },
  cancelLabel: {
    ...typography.body,
    color: colors.textPrimary,
  },
  filterRow: {
    minHeight: 56,
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
