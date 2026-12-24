import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardTileProps {
  card: DiscoverCard;
  onPress: () => void;
}

export function DiscoverCardTile({ card, onPress }: DiscoverCardTileProps) {
  return (
    <HapticPressable accessibilityLabel={card.title} onPress={onPress} style={styles.card}>
      <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
        locations={[0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.title}>{card.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    paddingLeft: 12,
    paddingRight: 4,
    paddingBottom: 12,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
