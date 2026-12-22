import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, radius, spacing, typography } from '@/theme';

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
    <FeedbackPressable
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={onPress}
      style={[styles.pill, selected && styles.selectedPill]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 32,
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceChip,
  },
  selectedPill: {
    backgroundColor: colors.accent,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  selectedLabel: {
    color: colors.onLight,
  },
});
