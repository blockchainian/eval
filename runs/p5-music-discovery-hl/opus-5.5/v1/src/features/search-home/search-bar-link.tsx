import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { Tappable } from '@/components/ui/tappable';
import { colors, radius, sizes, spacing } from '@/theme';

export interface SearchBarLinkProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchBarLink({ placeholder, onPress }: SearchBarLinkProps) {
  return (
    <Tappable
      testID="search-bar"
      accessibilityRole="button"
      accessibilityLabel={placeholder}
      accessibilityHint="Opens search"
      pressedOpacity={0.85}
      onPress={onPress}
      style={styles.bar}
    >
      <SymbolView
        name="magnifyingglass"
        tintColor={colors.searchBarText}
        size={24}
        weight="medium"
      />
      <Text style={styles.placeholder} numberOfLines={1}>
        {placeholder}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: sizes.searchBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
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
