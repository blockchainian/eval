import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  variant?: 'filled' | 'outline';
  selected?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
  testID?: string;
}

export function PillButton({
  label,
  variant = 'filled',
  selected = false,
  accessibilityLabel = label,
  onPress,
  testID,
}: PillButtonProps) {
  const isHighlighted = variant === 'filled' && selected;

  return (
    <HapticPressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={onPress}
      style={[
        styles.base,
        variant === 'outline' ? styles.outline : styles.filled,
        isHighlighted && styles.highlighted,
      ]}
    >
      <Text
        style={[
          styles.label,
          variant === 'outline' && styles.outlineLabel,
          isHighlighted && styles.highlightedLabel,
        ]}
      >
        {label}
      </Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 32,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  filled: {
    backgroundColor: colors.chip,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  highlighted: {
    backgroundColor: colors.accent,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  outlineLabel: {
    fontWeight: '700',
  },
  highlightedLabel: {
    color: colors.background,
  },
});
