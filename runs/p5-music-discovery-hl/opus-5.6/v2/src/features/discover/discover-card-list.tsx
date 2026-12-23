import { FlatList, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { openSearchResults } from '@/features/discover/open-search-results';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { DiscoverCard } from '@/types/music';

interface DiscoverCardListProps {
  cards: DiscoverCard[];
}

export function DiscoverCardList({ cards }: DiscoverCardListProps) {
  return (
    <FlatList
      horizontal
      data={cards}
      keyExtractor={(card) => card.id}
      showsHorizontalScrollIndicator={false}
      style={styles.list}
      contentContainerStyle={styles.listContent}
      renderItem={({ item: card }) => (
        <HapticPressable
          accessibilityLabel={card.title}
          onPress={() => openSearchResults(card.query)}
          style={styles.card}
        >
          <Image
            accessible={false}
            source={IMAGE_ASSETS[card.imageKey]}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <Text numberOfLines={2} style={styles.title}>
            {card.title}
          </Text>
        </HapticPressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    marginHorizontal: -layout.screenPadding,
  },
  listContent: {
    gap: 15.7,
    paddingHorizontal: layout.screenPadding,
  },
  card: {
    width: 110,
    height: 191,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingBottom: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  title: {
    ...typography.label,
    lineHeight: 17,
    color: colors.textPrimary,
  },
});
