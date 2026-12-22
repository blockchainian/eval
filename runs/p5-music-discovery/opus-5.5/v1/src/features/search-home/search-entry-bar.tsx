import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors, radius, spacing } from '@/theme';

export interface SearchEntryBarProps {
  placeholder: string;
  onPress: () => void;
}

/** White tappable search bar that opens the results screen. */
export function SearchEntryBar({ placeholder, onPress }: SearchEntryBarProps) {
  return (
    <PressableScale
      accessibilityRole="search"
      accessibilityLabel={placeholder}
      accessibilityHint="Opens search"
      onPress={onPress}
      style={styles.bar}
    >
      <SymbolView name="magnifyingglass" tintColor={colors.textInverse} size={22} weight="semibold" />
      <Text style={styles.placeholder} numberOfLines={1}>
        {placeholder}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  placeholder: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#535153',
  },
});
