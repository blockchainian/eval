import { Pressable, StyleSheet, Text } from 'react-native';
import { getHitSlop } from '@/lib/hit-slop';
import { colors, radius, spacing, typography } from '@/theme';

const PILL_HEIGHT = 32;

export interface PillButtonProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  testID?: string;
}

/** Filter chip: 32 pt tall, filled pill that turns green when selected. */
export function PillButton({
  label,
  selected = false,
  onPress,
  testID,
}: PillButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={getHitSlop(PILL_HEIGHT * 2, PILL_HEIGHT)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        selected ? styles.selected : styles.default,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: PILL_HEIGHT,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  default: {
    backgroundColor: colors.chip,
  },
  selected: {
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  selectedLabel: {
    color: colors.textInverse,
  },
});
