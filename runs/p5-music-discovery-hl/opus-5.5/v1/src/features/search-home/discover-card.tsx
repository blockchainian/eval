import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard as DiscoverCardData } from '@/types/music';

export interface DiscoverCardProps {
  card: DiscoverCardData;
  onPress: (card: DiscoverCardData) => void;
}

/**
 * Tall artwork card with its title over a bottom scrim.
 */
export function DiscoverCard({ card, onPress }: DiscoverCardProps) {
  return (
    <HapticPressable
      testID={`discover-card-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={card.title}
      onPress={() => onPress(card)}
      pressedOpacity={0.75}
      style={styles.card}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      <LinearGradient
        colors={[colors.transparent, colors.scrim]}
        style={styles.scrim}
        pointerEvents="none"
      />
      <Text style={styles.title} numberOfLines={2}>
        {card.title}
      </Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 190,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.surface,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 72,
  },
  title: {
    ...typography.cardTitle,
    fontSize: 13,
    letterSpacing: -0.2,
    color: colors.textPrimary,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingBottom: spacing.md + 2,
  },
});
