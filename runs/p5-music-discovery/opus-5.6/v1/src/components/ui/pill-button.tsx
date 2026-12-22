import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, layout, radius, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  onPress: () => void;
}

export function PillButton({ label, onPress }: PillButtonProps) {
  return (
    <FeedbackPressable onPress={onPress} style={styles.pill}>
      <Text style={styles.label}>{label}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: layout.minimumTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  label: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
