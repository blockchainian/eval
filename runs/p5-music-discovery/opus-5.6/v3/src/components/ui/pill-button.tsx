import { StyleSheet, Text } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, radius, spacing, typography } from '@/theme';

export interface PillButtonProps {
  label: string;
  onPress: () => void;
}

export function PillButton({ label, onPress }: PillButtonProps) {
  return (
    <PressableFeedback
      haptic="selection"
      hitSlop={6}
      onPress={onPress}
      style={styles.pill}
    >
      <Text style={styles.label}>{label}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
});
