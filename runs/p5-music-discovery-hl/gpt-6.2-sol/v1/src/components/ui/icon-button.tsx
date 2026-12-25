import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';
import { TouchButton } from './touch-button';

interface IconButtonProps {
  name: SymbolViewProps['name'];
  label: string;
  color?: string;
  size?: number;
  disabled?: boolean;
  state?: AccessibilityState;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}

export function IconButton({
  name, label, color = '#fff', size = 22, disabled, state, style, onPress,
}: IconButtonProps) {
  return (
    <TouchButton
      accessibilityLabel={label}
      accessibilityState={{ ...state, disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.button, style]}
    >
      <SymbolView name={name} size={size} tintColor={color} weight="medium" />
    </TouchButton>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
