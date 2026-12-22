import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  topInset: number;
  query: string;
  autoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (value: string) => void;
  onClearQuery: () => void;
  onCancel: () => void;
  onToggleFilter: (key: Exclude<SearchFilterKey, 'all'>) => void;
}

export function SearchHeader({
  topInset,
  query,
  autoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onClearQuery,
  onCancel,
  onToggleFilter,
}: SearchHeaderProps) {
  return (
    <View style={[styles.container, { paddingTop: topInset + 8 }]}>
      <View style={styles.inputRow}>
        <View style={styles.searchField}>
          <SymbolView
            name="magnifyingglass"
            tintColor={colors.textSecondary}
            size={16}
          />
          <TextInput
            testID="search-query-input"
            value={query}
            onChangeText={onChangeQuery}
            autoFocus={autoFocus}
            placeholder="What do you want to listen to?"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            selectionColor={colors.accent}
            accessibilityLabel="Search music catalog"
            style={styles.input}
          />
          {query.length > 0 ? (
            <Pressable
              testID="search-clear-button"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={12}
              onPress={() => {
                triggerSelectionHaptic();
                onClearQuery();
              }}
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.pressed,
              ]}
            >
              <SymbolView name="xmark" tintColor={colors.textPrimary} size={14} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="search-cancel-button"
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          onPress={() => {
            triggerSelectionHaptic();
            onCancel();
          }}
          style={({ pressed }) => [
            styles.cancelButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      {filters.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((filter) => {
            const selected = activeFilter === filter.key;
            return (
              <Pressable
                key={filter.key}
                testID={`filter-chip-${filter.key}`}
                accessibilityRole="button"
                accessibilityLabel={filter.label}
                accessibilityState={{ selected }}
                hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                onPress={() => {
                  triggerSelectionHaptic();
                  onToggleFilter(filter.key);
                }}
                style={({ pressed }) => [
                  styles.filterChip,
                  selected && styles.filterChipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterLabel,
                    selected && styles.filterLabelSelected,
                  ]}
                  numberOfLines={1}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.stickyHeader,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: 12,
  },
  searchField: {
    flex: 1,
    height: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  clearButton: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 32,
    justifyContent: 'center',
  },
  cancelLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  filterRow: {
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    gap: spacing.sm,
  },
  filterChip: {
    height: 32,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChip,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipSelected: {
    backgroundColor: colors.accent,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  filterLabelSelected: {
    color: colors.textOnLight,
  },
  pressed: {
    opacity: 0.72,
  },
});
