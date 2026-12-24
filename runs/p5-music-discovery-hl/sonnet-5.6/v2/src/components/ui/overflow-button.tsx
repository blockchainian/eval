import { StyleSheet, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

export interface OverflowButtonProps {
  accessibilityLabel: string;
  onPress: () => void;
}

export function OverflowButton({ accessibilityLabel, onPress }: OverflowButtonProps) {
  return (
    <HapticPressable accessibilityLabel={accessibilityLabel} onPress={onPress} style={styles.button}>
      <View style={styles.dot} />
      <View style={styles.dot} />
      <View style={styles.dot} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: colors.textSecondary,
  },
});
