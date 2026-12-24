import { StyleSheet } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { colors } from '@/theme';

export interface OverflowButtonProps {
  subject: string;
  onPress: () => void;
  color?: string;
  testID?: string;
}

export function OverflowButton({
  subject,
  onPress,
  color = colors.textSecondary,
  testID,
}: OverflowButtonProps) {
  return (
    <HapticPressable
      testID={testID}
      accessibilityLabel={`More options for ${subject}`}
      onPress={onPress}
      style={styles.button}
    >
      <Icon name="more" size={18} color={color} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
