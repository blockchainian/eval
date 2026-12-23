import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  type AccessibilityState,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';

const MINIMUM_TOUCH_TARGET = 44;

export interface IconButtonProps {
  symbolName: SymbolViewProps['name'];
  size: number;
  tintColor: string;
  weight?: SymbolViewProps['weight'];
  accessibilityLabel: string;
  accessibilityState?: AccessibilityState;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** A compact icon whose touch target still reaches 44x44 pt. */
export function IconButton({
  symbolName,
  size,
  tintColor,
  weight,
  accessibilityLabel,
  accessibilityState,
  onPress,
  style,
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      hitSlop={Math.max(0, (MINIMUM_TOUCH_TARGET - size) / 2)}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      <SymbolView
        name={symbolName}
        size={size}
        tintColor={tintColor}
        weight={weight}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.5,
  },
});
