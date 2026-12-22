import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardRowProps {
  cards: DiscoverCard[];
  onSelect: (card: DiscoverCard) => void;
}

/** Three equal-width vertical artwork cards with a bottom scrim and title. */
export function DiscoverCardRow({ cards, onSelect }: DiscoverCardRowProps) {
  return (
    <View style={styles.row}>
      {cards.map((card) => (
        <PressableScale
          key={card.id}
          accessibilityRole="button"
          accessibilityLabel={card.title}
          onPress={() => onSelect(card)}
          style={styles.card}
        >
          <Image
            source={IMAGE_ASSETS[card.imageKey]}
            contentFit="cover"
            accessible={false}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']}
            locations={[0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.title} numberOfLines={2}>
            {card.title}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  card: {
    flex: 1,
    aspectRatio: 110 / 191,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
