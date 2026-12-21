import { StyleSheet, Text } from 'react-native';
import { Tappable } from '@/components/ui/tappable';
import { colors, radius, sizes, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  testID?: string;
}

export function PillButton({
  label,
  selected = false,
  onPress,
  testID,
}: PillButtonProps) {
  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      onPress={onPress}
      style={[styles.base, selected ? styles.selected : styles.default]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: sizes.chipHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  default: {
    backgroundColor: colors.chipSurface,
  },
  selected: {
    backgroundColor: colors.accent,
  },
  label: {
    ...typography.bodyRegular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  selectedLabel: {
    color: colors.textOnAccent,
    fontWeight: '600',
  },
});
