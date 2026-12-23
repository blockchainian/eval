import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

interface DiscoverCardRowProps {
  cards: DiscoverCard[];
  onSelectQuery: (query: string) => void;
}

export function DiscoverCardRow({
  cards,
  onSelectQuery,
}: DiscoverCardRowProps) {
  return (
    <View style={styles.row}>
      {cards.map((card) => (
        <PressableFeedback
          key={card.id}
          accessibilityLabel={card.title}
          haptic="selection"
          onPress={() => {
            onSelectQuery(card.query);
          }}
          style={styles.card}
        >
          <Image
            accessible={false}
            contentFit="cover"
            source={IMAGE_ASSETS[card.imageKey]}
            style={StyleSheet.absoluteFill}
          />

          <LinearGradient
            colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.8)']}
            style={styles.scrim}
          />

          <Text style={styles.title}>{card.title}</Text>
        </PressableFeedback>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 16,
  },
  card: {
    flex: 1,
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
    height: '50%',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
