import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, radius, spacing } from '@/theme';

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
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: '#403E41',
  },
  selectedPill: {
    backgroundColor: colors.accent,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  selectedLabel: {
    color: colors.background,
  },
});
