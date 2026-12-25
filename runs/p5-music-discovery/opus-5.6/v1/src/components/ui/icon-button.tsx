import { StyleSheet, type AccessibilityState, type ColorValue } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors } from '@/theme';

export interface IconButtonProps {
  symbolName: SymbolViewProps['name'];
  accessibilityLabel: string;
  accessibilityState?: AccessibilityState;
  iconSize?: number;
  tintColor?: ColorValue;
  onPress: () => void;
  testID?: string;
}

/** Icon with a 44 by 44 point touch target. */
export function IconButton({
  symbolName,
  accessibilityLabel,
  accessibilityState,
  iconSize = 22,
  tintColor = colors.textPrimary,
  onPress,
  testID,
}: IconButtonProps) {
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      style={styles.touchTarget}
    >
      <SymbolView
        name={symbolName}
        size={iconSize}
        tintColor={tintColor}
        resizeMode="scaleAspectFit"
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
