import { ScrollView, StyleSheet, Text } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchFilterChipsProps {
  filterOptions: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchFilterChips({
  filterOptions,
  activeFilter,
  onChangeFilter,
}: SearchFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroller}
      contentContainerStyle={styles.chipRow}
    >
      {filterOptions.map((filterOption) => {
        const isActive = filterOption.key === activeFilter;

        return (
          <PressableFeedback
            key={filterOption.key}
            accessibilityLabel={filterOption.label}
            accessibilityState={{ selected: isActive }}
            haptic="selection"
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              onChangeFilter(isActive ? 'all' : filterOption.key);
            }}
            style={[styles.chip, isActive && styles.activeChip]}
          >
            <Text style={[styles.chipLabel, isActive && styles.activeChipLabel]}>
              {filterOption.label}
            </Text>
          </PressableFeedback>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipScroller: {
    minHeight: 44,
    flexGrow: 0,
  },
  chipRow: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
  },
  chip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterPill,
  },
  activeChip: {
    backgroundColor: colors.accent,
  },
  chipLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  activeChipLabel: {
    color: '#000000',
  },
});
