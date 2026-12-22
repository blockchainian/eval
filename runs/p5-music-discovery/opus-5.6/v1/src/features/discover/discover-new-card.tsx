import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverNewCardProps {
  discoverCard: DiscoverCard;
  onPress: () => void;
}

export function DiscoverNewCard({
  discoverCard,
  onPress,
}: DiscoverNewCardProps) {
  return (
    <FeedbackPressable
      accessibilityLabel={discoverCard.title}
      hapticFeedback="selection"
      onPress={onPress}
      style={styles.card}
    >
      <Image
        source={IMAGE_ASSETS[discoverCard.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.75)']}
        locations={[0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>
        {discoverCard.title}
      </Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 8,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    paddingBottom: spacing.xs,
  },
});
