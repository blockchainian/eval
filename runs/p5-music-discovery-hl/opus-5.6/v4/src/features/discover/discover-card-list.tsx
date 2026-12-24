import { FlatList, StyleSheet } from 'react-native';
import { DiscoverCardButton } from '@/features/discover/discover-card-button';
import { spacing } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverCardListProps {
  cards: DiscoverCard[];
  onSelectQuery: (query: string) => void;
}

export function DiscoverCardList({ cards, onSelectQuery }: DiscoverCardListProps) {
  return (
    <FlatList
      horizontal
      data={cards}
      keyExtractor={(card) => card.id}
      renderItem={({ item: card }) => (
        <DiscoverCardButton card={card} onPress={() => onSelectQuery(card.query)} />
      )}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    // Cards sit slightly further from their heading than the browse tiles do.
    paddingTop: spacing.xs,
  },
});
