import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, layout, radius, spacing, typography } from '@/theme';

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
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={(layout.minTouchTarget - PILL_HEIGHT) / 2}
      onPress={onPress}
      style={[styles.pill, selected && styles.selectedPill]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </HapticPressable>
  );
}

const PILL_HEIGHT = 32;

const styles = StyleSheet.create({
  pill: {
    minHeight: PILL_HEIGHT,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.chip,
  },
  selectedPill: {
    backgroundColor: colors.accent,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  selectedLabel: {
    color: colors.textOnLight,
  },
});
