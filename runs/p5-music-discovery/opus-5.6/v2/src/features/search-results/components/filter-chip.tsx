import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing } from '@/theme';

export interface FilterChipProps {
  label: string;
  isActive: boolean;
  onPress: () => void;
}

export function FilterChip({ label, isActive, onPress }: FilterChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        isActive && styles.activeChip,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, isActive && styles.activeLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 44,
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChip,
  },
  activeChip: {
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  activeLabel: {
    color: colors.onLight,
  },
});
