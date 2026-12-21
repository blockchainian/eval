import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Tappable } from '@/components/ui/tappable';
import { colors, sizes } from '@/theme';

export interface IconButtonProps {
  symbol: SymbolViewProps['name'];
  accessibilityLabel: string;
  onPress: () => void;
  size?: number;
  color?: string;
  weight?: SymbolViewProps['weight'];
  selected?: boolean;
  checked?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  symbol,
  accessibilityLabel,
  onPress,
  size = sizes.icon,
  color = colors.textPrimary,
  weight,
  selected,
  checked,
  style,
  testID,
}: IconButtonProps) {
  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, checked }}
      onPress={onPress}
      style={[styles.base, style]}
    >
      <SymbolView name={symbol} tintColor={color} size={size} weight={weight} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: sizes.touchTarget,
    minHeight: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
