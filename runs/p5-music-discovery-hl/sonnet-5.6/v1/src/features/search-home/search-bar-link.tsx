import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing } from '@/theme';

export interface SearchBarLinkProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchBarLink({ placeholder, onPress }: SearchBarLinkProps) {
  return (
    <HapticPressable
      accessibilityRole="search"
      accessibilityLabel={placeholder}
      onPress={onPress}
      style={styles.searchBar}
    >
      <SymbolView name="magnifyingglass" tintColor={colors.searchBarText} size={23} />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: 14,
    paddingHorizontal: spacing.lg,
    gap: 10,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBar,
  },
  placeholder: {
    flex: 1,
    color: colors.searchBarText,
    fontSize: 16,
    fontWeight: '500',
  },
});
