import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  queryText: string;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQueryText: (queryText: string) => void;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchHeader({
  queryText,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeQueryText,
  onChangeFilter,
}: SearchHeaderProps) {
  const safeAreaInsets = useSafeAreaInsets();

  return (
    <View
      style={[styles.header, { paddingTop: safeAreaInsets.top + spacing.sm }]}
    >
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <TextInput
            accessibilityLabel="Search query"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            keyboardAppearance="dark"
            onChangeText={onChangeQueryText}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.searchInput}
            value={queryText}
          />

          {queryText.length > 0 && (
            <IconButton
              accessibilityLabel="Clear search"
              symbolName="xmark"
              size={16}
              color={colors.textSecondary}
              onPress={() => onChangeQueryText('')}
            />
          )}
        </View>

        <HapticPressable
          accessibilityLabel="Cancel"
          hitSlop={{ top: 13, bottom: 13, left: 4, right: spacing.lg }}
          onPress={() => router.dismissTo('/search')}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      <ScrollView
        horizontal
        contentContainerStyle={styles.filterChips}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroller}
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
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.field,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 6,
    paddingLeft: 11,
    paddingRight: spacing.sm,
    color: colors.textPrimary,
    fontSize: typography.rowTitle.fontSize,
  },
  cancelLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filterScroller: {
    flexGrow: 0,
  },
  filterChips: {
    minHeight: 48,
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
