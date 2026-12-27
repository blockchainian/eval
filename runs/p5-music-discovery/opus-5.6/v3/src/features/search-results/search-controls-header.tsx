import { useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useDiscover } from '@/lib/api/music-queries';
import { colors, radius, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchControlsHeaderProps {
  searchText: string;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeSearchText: (searchText: string) => void;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchControlsHeader({
  searchText,
  shouldAutoFocus,
  filters,
  activeFilter,
  onChangeSearchText,
  onChangeFilter,
}: SearchControlsHeaderProps) {
  const router = useRouter();
  const { top: topInset } = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: topInset + spacing.sm }]}>
      <View style={styles.searchRow}>
        <SearchField
          searchText={searchText}
          shouldAutoFocus={shouldAutoFocus}
          onChangeSearchText={onChangeSearchText}
        />

        <HapticPressable
          hitSlop={{ top: 14, bottom: 14, left: 7, right: spacing.lg }}
          onPress={() => router.dismissTo('/search')}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.filterRow}
      >
        {filters.map((filter) => (
          <SearchFilterChip
            key={filter.key}
            label={filter.label}
            isActive={filter.key === activeFilter}
            onPress={() =>
              onChangeFilter(filter.key === activeFilter ? 'all' : filter.key)
            }
          />
        ))}
      </ScrollView>
    </View>
  );
}

interface SearchFieldProps {
  searchText: string;
  shouldAutoFocus: boolean;
  onChangeSearchText: (searchText: string) => void;
}

function SearchField({
  searchText,
  shouldAutoFocus,
  onChangeSearchText,
}: SearchFieldProps) {
  const searchInputRef = useRef<TextInputInstance>(null);
  const discover = useDiscover();

  function clearSearchText() {
    onChangeSearchText('');
    searchInputRef.current?.focus();
  }

  return (
    <View style={styles.searchField}>
      <TextInput
        ref={searchInputRef}
        value={searchText}
        onChangeText={onChangeSearchText}
        autoFocus={shouldAutoFocus}
        accessibilityLabel="Search music"
        placeholder={discover.data?.searchPlaceholder}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.accent}
        keyboardAppearance="dark"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        hitSlop={{ top: 6, bottom: 6 }}
        style={styles.searchInput}
      />

      {searchText !== '' && (
        <HapticPressable
          accessibilityLabel="Clear search"
          hitSlop={14}
          onPress={clearSearchText}
        >
          <SymbolView
            name="xmark"
            size={17}
            weight="regular"
            tintColor={colors.textSecondary}
          />
        </HapticPressable>
      )}
    </View>
  );
}

interface SearchFilterChipProps {
  label: string;
  isActive: boolean;
  onPress: () => void;
}

function SearchFilterChip({ label, isActive, onPress }: SearchFilterChipProps) {
  return (
    <HapticPressable
      accessibilityState={{ selected: isActive }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={[styles.chip, isActive && styles.activeChip]}
    >
      <Text style={[styles.chipLabel, isActive && styles.activeChipLabel]}>
        {label}
      </Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  header: {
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
    gap: spacing.md,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  searchInput: {
    ...typography.rowTitle,
    flex: 1,
    minHeight: 32,
    paddingVertical: 0,
    color: colors.textPrimary,
  },
  cancelLabel: {
    ...typography.body,
    letterSpacing: -0.4,
    color: colors.textPrimary,
  },
  // Keeps its height while the chips load, and leaves room for their hitSlop.
  filterRow: {
    minHeight: 56,
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  chip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chip,
  },
  activeChip: {
    backgroundColor: colors.accent,
  },
  chipLabel: {
    ...typography.body,
    letterSpacing: 0,
    color: colors.textPrimary,
  },
  activeChipLabel: {
    color: colors.onLight,
  },
});
