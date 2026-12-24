import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing } from '@/theme';

interface SearchEntryBarProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchEntryBar({ placeholder, onPress }: SearchEntryBarProps) {
  return (
    <HapticPressable
      haptic
      style={styles.bar}
      accessibilityRole="search"
      accessibilityLabel={placeholder}
      onPress={onPress}
    >
      <SymbolView name="magnifyingglass" size={24} weight="semibold" tintColor={colors.onLight} />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBarBackground,
  },
  placeholder: {
    flexShrink: 1,
    color: colors.onLight,
    fontSize: 16,
    fontWeight: '500',
  },
});
