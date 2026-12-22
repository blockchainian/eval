import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  topInset: number;
  queryText: string;
  autoFocusInput: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (text: string) => void;
  onClearQuery: () => void;
  onCancel: () => void;
  onToggleFilter: (filterKey: Exclude<SearchFilterKey, 'all'>) => void;
}

export function SearchHeader({
  topInset,
  queryText,
  autoFocusInput,
  filters,
  activeFilter,
  onChangeQuery,
  onClearQuery,
  onCancel,
  onToggleFilter,
}: SearchHeaderProps) {
  const handleFilterPress = (filterKey: Exclude<SearchFilterKey, 'all'>) => {
    triggerSelectionHaptic();
    onToggleFilter(filterKey);
  };

  const handleClearPress = () => {
    triggerSelectionHaptic();
    onClearQuery();
  };

  const handleCancelPress = () => {
    triggerSelectionHaptic();
    onCancel();
  };

  return (
    <View style={[styles.headerContainer, { paddingTop: topInset + 8 }]}>
      <View style={styles.inputRow}>
        <View style={styles.inputField}>
          <SymbolView
            name="magnifyingglass"
            size={15}
            tintColor={colors.textSecondary}
          />
          <TextInput
            testID="search-input"
            value={queryText}
            onChangeText={onChangeQuery}
            placeholder="What do you want to listen to?"
            placeholderTextColor={colors.textSecondary}
            autoFocus={autoFocusInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="never"
            selectionColor={colors.accent}
            accessibilityLabel="Search catalog"
            style={styles.textInput}
          />

          {queryText.length > 0 ? (
            <Pressable
              testID="clear-search-button"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={handleClearPress}
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.pressed,
              ]}
            >
              <SymbolView
                name="xmark"
                size={13}
                tintColor={colors.textPrimary}
              />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="cancel-search-button"
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          onPress={handleCancelPress}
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
          contentContainerStyle={styles.chipsContent}
          style={styles.chipsScroll}
        >
          {filters.map((filterOption) => {
            const isSelected = activeFilter === filterOption.key;
            return (
              <Pressable
                key={filterOption.key}
                testID={`filter-chip-${filterOption.key}`}
                accessibilityRole="button"
                accessibilityLabel={filterOption.label}
                accessibilityState={{ selected: isSelected }}
                hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                onPress={() => handleFilterPress(filterOption.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipLabel,
                    isSelected && styles.filterChipLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {filterOption.label}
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
  headerContainer: {
    backgroundColor: colors.stickyHeader,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2E2A30',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  inputField: {
    flex: 1,
    height: 32,
    borderRadius: radius.input,
    borderCurve: 'continuous',
    backgroundColor: colors.searchInput,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 8,
    gap: 8,
  },
  textInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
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
    fontSize: 14,
    color: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
  chipsScroll: {
    marginTop: 12,
  },
  chipsContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filterChip: {
    height: 32,
    borderRadius: radius.chip,
    borderCurve: 'continuous',
    backgroundColor: colors.filterPill,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.accent,
  },
  filterChipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  filterChipLabelActive: {
    color: colors.textOnLight,
  },
});
