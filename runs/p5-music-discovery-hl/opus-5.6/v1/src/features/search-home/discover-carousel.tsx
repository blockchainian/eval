import { FlatList, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCarouselProps {
  cards: DiscoverCard[];
  onSelectCard: (card: DiscoverCard) => void;
}

export function DiscoverCarousel({
  cards,
  onSelectCard,
}: DiscoverCarouselProps) {
  return (
    <FlatList
      horizontal
      data={cards}
      keyExtractor={(card) => card.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      renderItem={({ item: card }) => (
        <FeedbackPressable
          testID={`discover-card-${card.id}`}
          accessibilityLabel={card.title}
          onPress={() => onSelectCard(card)}
          style={styles.card}
        >
          <Image
            accessible={false}
            source={IMAGE_ASSETS[card.imageKey]}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.45)']}
            style={styles.scrim}
          />
          <Text numberOfLines={2} style={styles.title}>
            {card.title}
          </Text>
        </FeedbackPressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingTop: 5,
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: 110,
    height: 191,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  scrim: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 72,
  },
  title: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
});
