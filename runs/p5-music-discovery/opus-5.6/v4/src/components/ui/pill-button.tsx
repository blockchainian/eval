import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  variant?: 'filled' | 'outlined';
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
  const isOutlined = variant === 'outlined';

  return (
    <HapticPressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={onPress}
      style={[
        styles.base,
        isOutlined ? styles.outlined : styles.filled,
        !isOutlined && selected && styles.filledSelected,
      ]}
    >
      <Text
        style={[
          styles.label,
          isOutlined && styles.outlinedLabel,
          !isOutlined && selected && styles.filledSelectedLabel,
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
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  filled: {
    backgroundColor: colors.chipBackground,
  },
  filledSelected: {
    backgroundColor: colors.accent,
  },
  outlined: {
    borderWidth: 1,
    borderColor: colors.outline,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filledSelectedLabel: {
    color: colors.onAccent,
  },
  outlinedLabel: {
    ...typography.captionStrong,
  },
});
