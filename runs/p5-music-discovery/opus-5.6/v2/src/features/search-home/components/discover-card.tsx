import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text } from 'react-native';
import { PressableCard } from '@/components/ui/pressable-card';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard as DiscoverCardContent } from '@/types/music';

export interface DiscoverCardProps {
  card: DiscoverCardContent;
  width: number;
  onPress: () => void;
}

export function DiscoverCard({ card, width, onPress }: DiscoverCardProps) {
  return (
    <PressableCard
      accessibilityLabel={card.title}
      onPress={onPress}
      style={[styles.card, { width }]}
    >
      <Image
        accessible={false}
        source={IMAGE_ASSETS[card.imageKey]}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.8)']}
        style={styles.scrim}
      />
      <Text maxFontSizeMultiplier={1.25} numberOfLines={3} style={styles.title}>
        {card.title}
      </Text>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: {
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  scrim: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: '45%',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
