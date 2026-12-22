import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon, type IconName } from '@/components/ui/icon';
import { layout } from '@/theme';

interface IconButtonProps {
  icon: IconName;
  iconSize: number;
  color: string;
  accessibilityLabel: string;
  selected?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Icon centered in a 44x44 touch target. */
export function IconButton({
  icon,
  iconSize,
  color,
  accessibilityLabel,
  selected,
  onPress,
  style,
}: IconButtonProps) {
  return (
    <HapticPressable
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={[styles.touchTarget, style]}
    >
      <Icon name={icon} size={iconSize} color={color} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
