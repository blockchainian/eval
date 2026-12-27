import { StyleSheet } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  HapticPressable,
  type HapticPressableProps,
} from '@/components/ui/haptic-pressable';

const MINIMUM_TOUCH_TARGET = 44;

export interface IconButtonProps
  extends Omit<HapticPressableProps, 'children' | 'hitSlop'> {
  accessibilityLabel: string;
  symbolName: SymbolViewProps['name'];
  symbolWeight?: SymbolViewProps['weight'];
  size: number;
  color: string;
}

/** Icon that occupies its visual size in layout but keeps a 44pt touch target. */
export function IconButton({
  symbolName,
  symbolWeight = 'regular',
  size,
  color,
  style,
  ...pressableProps
}: IconButtonProps) {
  return (
    <HapticPressable
      {...pressableProps}
      hitSlop={Math.max(0, (MINIMUM_TOUCH_TARGET - size) / 2)}
      style={[styles.button, { width: size, height: size }, style]}
    >
      <SymbolView
        name={symbolName}
        size={size}
        tintColor={color}
        weight={symbolWeight}
      />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
