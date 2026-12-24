import { Pressable, StyleSheet, Text } from 'react-native';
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
import type { DiscoverCard } from '@/types/music';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface DiscoverVerticalCardProps {
  card: DiscoverCard;
  onPress: (card: DiscoverCard) => void;
  testID?: string;
}

export function DiscoverVerticalCard({
  card,
  onPress,
  testID,
}: DiscoverVerticalCardProps) {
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
    onPress(card);
  };

  return (
    <AnimatedPressable
      testID={testID ?? `discover-card-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Discover ${card.title}`}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.card, animatedCardStyle]}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.78)']}
        locations={[0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <Text style={styles.title} numberOfLines={2}>
        {card.title}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 191,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
});
