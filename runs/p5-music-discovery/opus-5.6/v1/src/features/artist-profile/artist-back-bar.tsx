import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { colors, layout, spacing } from '@/theme';

export interface ArtistBackBarProps {
  scrollOffset: SharedValue<number>;
  /** Scroll offset at which the hero has fully left the bar. */
  heroHeight: number;
  onGoBack: () => void;
}

/** Keeps Back reachable, and turns opaque once content scrolls beneath it. */
export function ArtistBackBar({
  scrollOffset,
  heroHeight,
  onGoBack,
}: ArtistBackBarProps) {
  const insets = useSafeAreaInsets();
  const barHeight = insets.top + layout.minimumTouchTarget;

  const backgroundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollOffset.get(),
      [heroHeight - barHeight * 2, heroHeight - barHeight],
      [0, 1],
      'clamp',
    ),
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.bar, { height: barHeight, paddingTop: insets.top }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.background, backgroundStyle]}
      />
      <IconButton
        accessibilityLabel="Back"
        onPress={onGoBack}
        symbolName="chevron.left"
        symbolSize={22}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    paddingLeft: spacing.xs,
  },
  background: {
    backgroundColor: colors.artistBackground,
  },
});
