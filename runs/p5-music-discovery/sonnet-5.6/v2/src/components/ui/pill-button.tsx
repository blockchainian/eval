import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, typography } from '@/theme';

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
    <HapticPressable
      haptic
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
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 32,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChip,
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
