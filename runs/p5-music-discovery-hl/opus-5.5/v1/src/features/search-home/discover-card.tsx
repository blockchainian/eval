import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard as DiscoverCardData } from '@/types/music';

export interface DiscoverCardProps {
  card: DiscoverCardData;
  onPress: (card: DiscoverCardData) => void;
}

const DISCOVER_ASPECT_RATIO = 330 / 574;

export function DiscoverCard({ card, onPress }: DiscoverCardProps) {
  return (
    <Tappable
      testID={`discover-card-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={card.title}
      hitSlop={0}
      pressedOpacity={0.8}
      onPress={() => onPress(card)}
      style={styles.card}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />
      <LinearGradient
        colors={[colors.transparent, colors.scrim]}
        locations={[0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text
        style={styles.title}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {card.title}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: DISCOVER_ASPECT_RATIO,
    overflow: 'hidden',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    justifyContent: 'flex-end',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  title: {
    ...typography.tileTitle,
    fontSize: 15,
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
});
