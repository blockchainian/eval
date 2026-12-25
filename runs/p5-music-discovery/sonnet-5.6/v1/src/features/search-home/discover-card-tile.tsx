import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { DiscoverCard } from '@/types/music';

interface DiscoverCardTileProps {
  card: DiscoverCard;
  onPress: () => void;
}

export function DiscoverCardTile({ card, onPress }: DiscoverCardTileProps) {
  return (
    <HapticPressable haptic style={styles.card} accessibilityLabel={card.title} onPress={onPress}>
      <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} contentFit="cover" />

      {/* Bottom scrim keeps the title legible */}
      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.75)']}
        locations={[0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Text style={styles.title}>{card.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    padding: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
