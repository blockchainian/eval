import { FlatList, StyleSheet } from 'react-native';
import { PillButton } from '@/components/ui/pill-button';
import { spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchFilterChipsProps {
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function SearchFilterChips({
  filters,
  activeFilter,
  onChangeFilter,
}: SearchFilterChipsProps) {
  return (
    <FlatList
      horizontal
      data={filters}
      extraData={activeFilter}
      keyExtractor={(filter) => filter.key}
      renderItem={({ item: filter }) => (
        <PillButton
          testID={`filter-${filter.key}`}
          label={filter.label}
          selected={filter.key === activeFilter}
          onPress={() => onChangeFilter(filter.key === activeFilter ? 'all' : filter.key)}
        />
      )}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.list}
      contentContainerStyle={styles.chips}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flexGrow: 0,
    minHeight: 32,
    overflow: 'visible',
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
