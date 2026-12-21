import { SymbolView, type SFSymbol } from 'expo-symbols';
import { StyleSheet, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import { HapticPressable, type HapticFeedback } from '@/components/ui/haptic-pressable';
import { colors, layout } from '@/theme';

export interface IconButtonProps {
  symbol: SFSymbol;
  accessibilityLabel: string;
  accessibilityRole?: AccessibilityRole;
  onPress: () => void;
  size?: number;
  tintColor?: string;
  haptic?: HapticFeedback;
  accessibilityState?: { selected?: boolean; checked?: boolean };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * SF Symbol button with a minimum 44x44 pt touch target.
 */
export function IconButton({
  symbol,
  accessibilityLabel,
  accessibilityRole = 'button',
  onPress,
  size = 24,
  tintColor = colors.textPrimary,
  haptic,
  accessibilityState,
  style,
  testID,
}: IconButtonProps) {
  return (
    <HapticPressable
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      haptic={haptic}
      onPress={onPress}
      style={[styles.base, style]}
    >
      <SymbolView name={symbol} size={size} tintColor={tintColor} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
