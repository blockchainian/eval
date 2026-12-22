import { ScrollView, StyleSheet } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchFilterChipsProps {
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onPressFilter: (filter: SearchFilterKey) => void;
}

export function SearchFilterChips({
  filters,
  activeFilter,
  onPressFilter,
}: SearchFilterChipsProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.scroller}
      contentContainerStyle={styles.chips}
    >
      {filters.map((filter) => (
        <PillButton
          key={filter.key}
          testID={`filter-chip-${filter.key}`}
          label={filter.label}
          selected={filter.key === activeFilter}
          onPress={() => onPressFilter(filter.key)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: {
    flexGrow: 0,
  },
  chips: {
    // Reserves the chip row so results do not jump once the filters load.
    minHeight: 56,
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
