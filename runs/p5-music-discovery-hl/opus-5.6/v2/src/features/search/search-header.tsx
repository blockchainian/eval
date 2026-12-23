import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchHeaderProps {
  searchText: string;
  onChangeSearchText: (searchText: string) => void;
  shouldFocusInput: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeFilter: (filter: SearchFilterKey) => void;
  onCancel: () => void;
}

export function SearchHeader({
  searchText,
  onChangeSearchText,
  shouldFocusInput,
  filters,
  activeFilter,
  onChangeFilter,
  onCancel,
}: SearchHeaderProps) {
  const { top } = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: top + spacing.sm }]}>
      {/* Query field */}
      <View style={styles.inputRow}>
        <View style={styles.field}>
          <TextInput
            accessibilityLabel="Search query"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldFocusInput}
            hitSlop={{ top: 6, bottom: 6 }}
            keyboardAppearance="dark"
            onChangeText={onChangeSearchText}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={searchText}
          />
          {searchText.length > 0 && (
            <IconButton
              icon="close"
              iconSize={15}
              color={colors.textSecondary}
              accessibilityLabel="Clear search"
              onPress={() => onChangeSearchText('')}
              style={styles.clearButton}
            />
          )}
        </View>

        <HapticPressable hitSlop={14} onPress={onCancel}>
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.filters}
        contentContainerStyle={styles.filtersContent}
      >
        {filters.map((filter) => {
          const isActive = filter.key === activeFilter;

          return (
            <PillButton
              key={filter.key}
              label={filter.label}
              selected={isActive}
              onPress={() => onChangeFilter(isActive ? 'all' : filter.key)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.surface,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: layout.screenPadding,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.field,
  },
  input: {
    ...typography.body,
    flex: 1,
    paddingVertical: 0,
    paddingLeft: 11,
    color: colors.textPrimary,
  },
  clearButton: {
    marginVertical: -6,
    marginRight: -4,
  },
  cancelLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filters: {
    flexGrow: 0,
  },
  filtersContent: {
    gap: spacing.sm,
    minHeight: 56,
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    paddingHorizontal: layout.screenPadding,
  },
});
