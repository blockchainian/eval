import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardRowProps {
  cards: DiscoverCard[];
  onSelectQuery: (query: string) => void;
}

export function DiscoverCardRow({ cards, onSelectQuery }: DiscoverCardRowProps) {
  return (
    <View style={styles.row}>
      {cards.map((card) => (
        <HapticPressable
          key={card.id}
          accessibilityLabel={card.title}
          onPress={() => onSelectQuery(card.query)}
          style={styles.card}
        >
          <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.5)']}
            style={styles.titleScrim}
          />

          <Text numberOfLines={2} style={styles.cardTitle}>
            {card.title}
          </Text>
        </HapticPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  card: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  titleScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '35%',
  },
  cardTitle: {
    ...typography.captionStrong,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingBottom: spacing.md,
    color: colors.textPrimary,
  },
});
