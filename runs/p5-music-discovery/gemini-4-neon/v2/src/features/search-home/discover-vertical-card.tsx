import { Pressable, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverVerticalCardProps {
  card: DiscoverCard;
  onPress: (card: DiscoverCard) => void;
}

export function DiscoverVerticalCard({
  card,
  onPress,
}: DiscoverVerticalCardProps) {
  const reducedMotion = useReducedMotion();

  const handlePress = () => {
    triggerSelectionHaptic();
    onPress(card);
  };

  return (
    <Pressable
      testID={`discover-card-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Discover ${card.title}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.pressed,
        pressed && !reducedMotion && styles.pressedScale,
      ]}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.25)', 'rgba(0, 0, 0, 0.82)']}
        locations={[0.35, 0.68, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Text style={styles.title} numberOfLines={2}>
        {card.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 191,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 12,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.84,
  },
  pressedScale: {
    transform: [{ scale: 0.98 }],
  },
  title: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    lineHeight: 17,
  },
});
