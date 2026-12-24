import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardRowProps {
  cards: DiscoverCard[];
  onSelectCard: (card: DiscoverCard) => void;
}

export function DiscoverCardRow({ cards, onSelectCard }: DiscoverCardRowProps) {
  return (
    <View style={styles.row}>
      {cards.map((card) => (
        <Pressable
          key={card.id}
          testID={`discover-card-${card.id}`}
          accessibilityRole="button"
          accessibilityLabel={card.title}
          onPress={() => {
            onSelectCard(card);
          }}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <Image
            source={IMAGE_ASSETS[card.imageKey]}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
          />

          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.75)']}
            style={styles.scrim}
          />

          <Text style={styles.cardTitle} numberOfLines={2}>
            {card.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    aspectRatio: 0.62,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  cardPressed: {
    opacity: 0.84,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '48%',
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingBottom: 10,
    zIndex: 1,
  },
});
