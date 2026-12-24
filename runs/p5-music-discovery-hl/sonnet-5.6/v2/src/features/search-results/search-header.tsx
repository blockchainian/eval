import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  query: string;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onSelectFilter: (filter: SearchFilterKey) => void;
  onCancel: () => void;
}

export function SearchHeader({
  query,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onSelectFilter,
  onCancel,
}: SearchHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.searchRow}>
        <View style={styles.inputContainer}>
          <TextInput
            accessibilityLabel="Search"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            keyboardAppearance="dark"
            onChangeText={onChangeQuery}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={query}
          />
          {query.length > 0 && (
            <HapticPressable
              accessibilityLabel="Clear search"
              onPress={() => onChangeQuery('')}
              style={styles.clearButton}
            >
              <SymbolView name="xmark" size={18} tintColor={colors.textSecondary} />
            </HapticPressable>
          )}
        </View>
        <HapticPressable hitSlop={12} onPress={onCancel}>
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      <FlatList
        horizontal
        contentContainerStyle={styles.chipList}
        data={filters}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(filterOption) => filterOption.key}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item: filterOption }) => {
          const isActive = filterOption.key === activeFilter;

          return (
            <HapticPressable
              accessibilityState={{ selected: isActive }}
              hitSlop={6}
              onPress={() => onSelectFilter(isActive ? 'all' : filterOption.key)}
              style={[styles.chip, isActive && styles.activeChip]}
            >
              <Text style={[styles.chipLabel, isActive && styles.activeChipLabel]}>
                {filterOption.label}
              </Text>
            </HapticPressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.searchHeader,
    paddingBottom: spacing.sm,
    gap: spacing.lg,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  inputContainer: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchInput,
  },
  input: {
    flex: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
    color: colors.textPrimary,
    fontSize: 16,
  },
  clearButton: {
    width: 36,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 14,
  },
  chipList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chip,
  },
  activeChip: {
    backgroundColor: colors.chipSelected,
  },
  chipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  activeChipLabel: {
    color: colors.onAccent,
  },
});
