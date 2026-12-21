import * as Haptics from 'expo-haptics';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface TappableProps extends Omit<PressableProps, 'style'> {
  style?:
    | StyleProp<ViewStyle>
    | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
  pressedOpacity?: number;
}

/**
 * Pressable with selection haptics and an opacity-only pressed state, so the
 * feedback stays the same when Reduce Motion is on.
 */
export function Tappable({
  style,
  pressedOpacity = 0.6,
  hitSlop = 8,
  onPress,
  ...rest
}: TappableProps) {
  function handlePress(event: GestureResponderEvent) {
    Haptics.selectionAsync().catch(() => undefined);
    onPress?.(event);
  }

  return (
    <Pressable
      {...rest}
      hitSlop={hitSlop}
      onPress={handlePress}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && { opacity: pressedOpacity },
      ]}
    />
  );
}
