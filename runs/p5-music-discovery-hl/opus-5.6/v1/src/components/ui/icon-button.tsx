import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  FeedbackPressable,
  type FeedbackPressableProps,
} from '@/components/ui/feedback-pressable';

export interface IconButtonProps
  extends Omit<FeedbackPressableProps, 'children' | 'style'> {
  accessibilityLabel: string;
  symbolName: SymbolViewProps['name'];
  symbolSize: number;
  symbolWeight?: SymbolViewProps['weight'];
  tintColor: string;
  style?: StyleProp<ViewStyle>;
}

/** Symbol-only button with a 44x44 pt touch target. */
export function IconButton({
  symbolName,
  symbolSize,
  symbolWeight = 'regular',
  tintColor,
  style,
  ...pressableProps
}: IconButtonProps) {
  return (
    <FeedbackPressable {...pressableProps} style={[styles.touchTarget, style]}>
      <SymbolView
        name={symbolName}
        size={symbolSize}
        weight={symbolWeight}
        tintColor={tintColor}
      />
    </FeedbackPressable>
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
