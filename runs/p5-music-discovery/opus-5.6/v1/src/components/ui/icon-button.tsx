import { StyleSheet } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  FeedbackPressable,
  type FeedbackPressableProps,
} from '@/components/ui/feedback-pressable';
import { colors, layout } from '@/theme';

export interface IconButtonProps
  extends Omit<FeedbackPressableProps, 'children' | 'style'> {
  accessibilityLabel: string;
  symbolName: SymbolViewProps['name'];
  symbolSize?: number;
  tintColor?: string;
}

export function IconButton({
  symbolName,
  symbolSize = 24,
  tintColor = colors.textPrimary,
  ...pressableProps
}: IconButtonProps) {
  return (
    <FeedbackPressable {...pressableProps} style={styles.touchTarget}>
      <SymbolView name={symbolName} size={symbolSize} tintColor={tintColor} />
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    width: layout.minimumTouchTarget,
    height: layout.minimumTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
