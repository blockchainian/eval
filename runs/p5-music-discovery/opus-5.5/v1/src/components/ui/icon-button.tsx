import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { getHitSlop } from '@/lib/hit-slop';
import { colors } from '@/theme';

export type SymbolName = ComponentProps<typeof SymbolView>['name'];

export interface IconButtonProps {
  symbol: SymbolName;
  accessibilityLabel: string;
  onPress: () => void;
  size?: number;
  color?: string;
  accessibilityState?: { selected?: boolean };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Compact SF Symbol button whose touch area is expanded to 44x44 pt. */
export function IconButton({
  symbol,
  accessibilityLabel,
  onPress,
  size = 24,
  color = colors.textPrimary,
  accessibilityState,
  style,
  testID,
}: IconButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      hitSlop={getHitSlop(size)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        pressed && styles.pressed,
        style,
      ]}
    >
      <SymbolView name={symbol} tintColor={color} size={size} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
