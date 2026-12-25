import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface BrowseCategoryCardProps {
  tile: BrowseCategoryTile;
  variant: 'compact' | 'tall';
  onPress: (tile: BrowseCategoryTile) => void;
  testID?: string;
}

export function BrowseCategoryCard({
  tile,
  variant,
  onPress,
  testID,
}: BrowseCategoryCardProps) {
  const reducedMotion = useReducedMotion();
  const pressProgress = useSharedValue(0);

  const animatedCardStyle = useAnimatedStyle(() => {
    const scale = reducedMotion ? 1 : 1 - pressProgress.value * 0.025;
    const opacity = 1 - pressProgress.value * 0.14;
    return {
      transform: [{ scale }],
      opacity,
    };
  });

  const handlePressIn = () => {
    pressProgress.value = withTiming(1, { duration: reducedMotion ? 0 : 90 });
  };

  const handlePressOut = () => {
    pressProgress.value = withTiming(0, { duration: reducedMotion ? 0 : 120 });
  };

  const handlePress = () => {
    triggerSelectionHaptic();
    onPress(tile);
  };

  const isTall = variant === 'tall';

  return (
    <AnimatedPressable
      testID={testID ?? `browse-tile-${tile.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${tile.title}`}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.card,
        isTall ? styles.tallCard : styles.compactCard,
        { backgroundColor: tile.backgroundColor },
        animatedCardStyle,
      ]}
    >
      {isTall ? (
        <LinearGradient
          colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.42)']}
          locations={[0, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      <Text
        style={[styles.title, isTall ? styles.tallTitle : styles.compactTitle]}
        numberOfLines={2}
      >
        {tile.title}
      </Text>

      <View
        style={[
          styles.artworkShadowWrap,
          isTall ? styles.tallArtworkPosition : styles.compactArtworkPosition,
        ]}
        pointerEvents="none"
      >
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={styles.artwork}
          contentFit="cover"
        />
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
  },
  compactCard: {
    height: 66,
  },
  tallCard: {
    height: 107,
  },
  title: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    zIndex: 1,
  },
  compactTitle: {
    paddingTop: 10,
    paddingLeft: 10,
    paddingRight: 58,
  },
  tallTitle: {
    paddingTop: 12,
    paddingLeft: 12,
    paddingRight: 52,
  },
  artworkShadowWrap: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.38,
    shadowRadius: 4,
    elevation: 4,
  },
  compactArtworkPosition: {
    right: -12,
    bottom: -6,
  },
  tallArtworkPosition: {
    right: -10,
    bottom: -2,
  },
  artwork: {
    width: '100%',
    height: '100%',
    borderRadius: radius.xs,
  },
});
