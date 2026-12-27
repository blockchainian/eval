import { useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

const SEARCH_INPUT_HEIGHT = 32;

export interface SearchHeaderProps {
  searchText: string;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeSearchText: (searchText: string) => void;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchHeader({
  searchText,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeSearchText,
  onChangeFilter,
}: SearchHeaderProps) {
  const { top } = useSafeAreaInsets();
  const searchInputRef = useRef<TextInputInstance>(null);

  const clearSearchText = () => {
    onChangeSearchText('');
    searchInputRef.current?.focus();
  };

  return (
    <View style={[styles.header, { paddingTop: top + spacing.sm }]}>
      <View style={styles.searchLine}>
        <View style={styles.searchField}>
          <TextInput
            ref={searchInputRef}
            testID="search-input"
            accessibilityLabel="Search"
            value={searchText}
            onChangeText={onChangeSearchText}
            autoFocus={shouldAutoFocus}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            keyboardAppearance="dark"
            selectionColor={colors.accent}
            hitSlop={6}
            style={styles.searchInput}
          />
          {searchText !== '' ? (
            <View style={styles.clearButton}>
              <IconButton
                symbolName="xmark"
                symbolSize={16}
                color={colors.textSecondary}
                accessibilityLabel="Clear search"
                onPress={clearSearchText}
              />
            </View>
          ) : null}
        </View>

        <HapticPressable
          hitSlop={14}
          accessibilityLabel="Cancel"
          onPress={() => router.dismissTo('/search')}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.filterChips}
      >
        {filters.map(({ key, label }) => (
          <PillButton
            key={key}
            variant="filled"
            label={label}
            isSelected={key === activeFilter}
            onPress={() => onChangeFilter(key === activeFilter ? 'all' : key)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.headerSurface,
    paddingBottom: spacing.sm,
  },
  searchLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SEARCH_INPUT_HEIGHT,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.inputSurface,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    paddingLeft: 11,
    paddingVertical: spacing.xs,
    color: colors.textPrimary,
  },
  clearButton: {
    // Keeps the 44pt touch target from stretching the field.
    marginVertical: -spacing.sm,
    marginRight: -spacing.xs,
  },
  cancelLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filterChips: {
    // Reserves the chip row while the filters load.
    minHeight: 48,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
});
