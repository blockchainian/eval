import { StyleSheet, type AccessibilityState } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { layout } from '@/theme';

export interface IconButtonProps {
  symbolName: SymbolViewProps['name'];
  symbolSize: number;
  symbolWeight?: SymbolViewProps['weight'];
  color: string;
  accessibilityLabel: string;
  accessibilityState?: AccessibilityState;
  onPress: () => void;
  testID?: string;
}

/** SF Symbol button centered in a 44pt touch target. */
export function IconButton({
  symbolName,
  symbolSize,
  symbolWeight = 'regular',
  color,
  accessibilityLabel,
  accessibilityState,
  onPress,
  testID,
}: IconButtonProps) {
  return (
    <HapticPressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      style={styles.touchTarget}
    >
      <SymbolView
        name={symbolName}
        size={symbolSize}
        weight={symbolWeight}
        tintColor={color}
      />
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
