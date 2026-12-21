import { StyleSheet, Text } from 'react-native';
import { Control } from '@/components/ui/controls';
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
    <Control
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
      onPress={onPress}
      style={[styles.base, selected && styles.selected]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </Control>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: '#413f42',
  },
  selected: {
    backgroundColor: colors.accent,
  },
  label: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  selectedLabel: {
    color: colors.background,
  },
});
