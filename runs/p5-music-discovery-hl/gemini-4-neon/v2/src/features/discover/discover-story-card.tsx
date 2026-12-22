import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverStoryCardProps {
  card: DiscoverCard;
  onSelectCard: (query: string) => void;
  testID?: string;
}

export function DiscoverStoryCard({
  card,
  onSelectCard,
  testID,
}: DiscoverStoryCardProps) {
  function handlePress() {
    triggerSelectionHaptic();
    onSelectCard(card.query);
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Discover ${card.title}`}
      onPress={handlePress}
      style={styles.card}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessible={false}
      />

      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.72)']}
        style={styles.scrim}
        pointerEvents="none"
      />

      <Text style={styles.title} numberOfLines={2}>
        {card.title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 330 / 574,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
});
