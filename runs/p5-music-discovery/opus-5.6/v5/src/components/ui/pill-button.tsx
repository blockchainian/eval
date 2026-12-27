import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  variant: 'filled' | 'outlined';
  isSelected?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
  testID?: string;
}

export function PillButton({
  label,
  variant,
  isSelected = false,
  accessibilityLabel = label,
  onPress,
  testID,
}: PillButtonProps) {
  const isHighlighted = variant === 'filled' && isSelected;

  return (
    <HapticPressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSelected }}
      hitSlop={6}
      onPress={onPress}
      style={[
        styles.pill,
        variant === 'filled' ? styles.filled : styles.outlined,
        isHighlighted && styles.highlighted,
      ]}
    >
      <Text
        style={[
          variant === 'filled' ? styles.filledLabel : styles.outlinedLabel,
          isHighlighted && styles.highlightedLabel,
        ]}
      >
        {label}
      </Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 32,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  filled: {
    backgroundColor: colors.chipSurface,
  },
  outlined: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  highlighted: {
    backgroundColor: colors.accent,
  },
  filledLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  outlinedLabel: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
  highlightedLabel: {
    color: colors.textOnLight,
  },
});
