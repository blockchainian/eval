import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchStickyHeaderProps {
  query: string;
  onChangeQuery: (nextQuery: string) => void;
  onClearQuery: () => void;
  onCancel: () => void;
  autoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onSelectFilter: (filterKey: Exclude<SearchFilterKey, 'all'>) => void;
}

export function SearchStickyHeader({
  query,
  onChangeQuery,
  onClearQuery,
  onCancel,
  autoFocus,
  filters,
  activeFilter,
  onSelectFilter,
}: SearchStickyHeaderProps) {
  const insets = useSafeAreaInsets();

  const handleClearPress = () => {
    triggerSelectionHaptic();
    onClearQuery();
  };

  const handleCancelPress = () => {
    triggerSelectionHaptic();
    onCancel();
  };

  const handleFilterPress = (filterKey: Exclude<SearchFilterKey, 'all'>) => {
    triggerSelectionHaptic();
    onSelectFilter(filterKey);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.inputRow}>
        <View style={styles.searchField}>
          <SymbolView
            name="magnifyingglass"
            size={16}
            tintColor={colors.textSecondary}
          />

          <TextInput
            testID="search-input"
            value={query}
            onChangeText={onChangeQuery}
            placeholder="What do you want to listen to?"
            placeholderTextColor={colors.textSecondary}
            autoFocus={autoFocus}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="never"
            selectionColor={colors.accent}
            accessibilityLabel="Search catalog"
            style={styles.searchInput}
          />

          {query.length > 0 ? (
            <Pressable
              testID="search-clear-button"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={handleClearPress}
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.pressed,
              ]}
            >
              <SymbolView name="xmark" size={14} tintColor={colors.textPrimary} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="search-cancel-button"
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          onPress={handleCancelPress}
          style={({ pressed }) => [
            styles.cancelButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.cancelLabel} numberOfLines={1}>
            Cancel
          </Text>
        </Pressable>
      </View>

      {filters.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filterScrollContent}
        >
          {filters.map((option) => {
            const isSelected = activeFilter === option.key;

            return (
              <Pressable
                key={option.key}
                testID={`filter-chip-${option.key}`}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: isSelected }}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                onPress={() => handleFilterPress(option.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  isSelected && styles.filterChipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipLabel,
                    isSelected && styles.filterChipLabelSelected,
                  ]}
                  numberOfLines={1}
                >
                  {option.label}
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
    backgroundColor: colors.searchHeaderBackground,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.searchFieldBackground,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    paddingVertical: 6,
  },
  clearButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  cancelLabel: {
    ...typography.body,
    color: colors.textPrimary,
  },
  filterScrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: 32,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChipBackground,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipSelected: {
    backgroundColor: colors.accent,
  },
  filterChipLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filterChipLabelSelected: {
    color: colors.black,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.72,
  },
});
