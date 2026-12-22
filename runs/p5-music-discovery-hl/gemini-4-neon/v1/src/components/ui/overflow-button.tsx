import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors } from '@/theme';

interface OverflowButtonProps {
  accessibilityLabel: string;
  onPress: () => void;
  color?: string;
  size?: number;
  testID?: string;
}

export function OverflowButton({
  accessibilityLabel,
  onPress,
  color = colors.textSecondary,
  size = 18,
  testID,
}: OverflowButtonProps) {
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      haptic="light"
      hitSlop={{ top: 12, bottom: 12, left: 10, right: 10 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.button}
    >
      <SymbolView
        name="ellipsis"
        tintColor={color}
        size={size}
        fallback={<Text style={[styles.fallback, { color }]}>•••</Text>}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    fontSize: 14,
    letterSpacing: 1,
  },
});
