import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { colors } from '@/theme';

/** Scroll distances between which the hero slides under the bar. */
const BACKDROP_FADE_RANGE = [180, 260];

interface ArtistNavigationBarProps {
  scrollOffset: SharedValue<number>;
}

function goBack(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/search');
}

/** Back button that stays put, gaining a backdrop once the hero scrolls away. */
export function ArtistNavigationBar({ scrollOffset }: ArtistNavigationBarProps) {
  const { top } = useSafeAreaInsets();

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollOffset.value, BACKDROP_FADE_RANGE, [0, 1], 'clamp'),
  }));

  return (
    <View pointerEvents="box-none" style={[styles.bar, { paddingTop: Math.max(top - 13, 0) }]}>
      <Animated.View pointerEvents="none" style={[styles.backdrop, backdropStyle]} />
      <IconButton
        icon="back"
        iconSize={17}
        color={colors.textPrimary}
        accessibilityLabel="Go back"
        onPress={goBack}
        style={styles.backButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.artistBackground,
  },
  backButton: {
    marginLeft: 9,
  },
});
