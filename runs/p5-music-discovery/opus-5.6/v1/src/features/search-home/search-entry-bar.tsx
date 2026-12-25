import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { openEmptySearch } from '@/features/search-home/open-search-results';
import { colors, radius, spacing } from '@/theme';

export interface SearchEntryBarProps {
  placeholder: string;
}

export function SearchEntryBar({ placeholder }: SearchEntryBarProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={placeholder}
      onPress={openEmptySearch}
      style={styles.searchBar}
    >
      <SymbolView
        name="magnifyingglass"
        size={22}
        tintColor={colors.onAccent}
        resizeMode="scaleAspectFit"
      />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBar,
  },
  placeholder: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.searchBarText,
  },
});
