import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export interface SearchEntryBarProps {
  placeholder: string;
  onPress: () => void;
}

export function SearchEntryBar({ placeholder, onPress }: SearchEntryBarProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={placeholder}
      onPress={onPress}
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <SymbolView
        name="magnifyingglass"
        size={22}
        weight="semibold"
        tintColor={colors.onLight}
      />
      <Text numberOfLines={1} style={styles.placeholder}>
        {placeholder}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchEntry,
  },
  pressed: {
    opacity: 0.85,
  },
  placeholder: {
    ...typography.rowTitle,
    flex: 1,
    color: colors.searchField,
  },
});
