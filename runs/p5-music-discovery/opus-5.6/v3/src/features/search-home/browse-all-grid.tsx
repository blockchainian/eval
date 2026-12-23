import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { TiltedArtwork } from '@/features/search-home/tilted-artwork';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const GRID_GAP = 15;

interface BrowseAllGridProps {
  tiles: BrowseCategoryTile[];
  onSelectQuery: (query: string) => void;
}

export function BrowseAllGrid({ tiles, onSelectQuery }: BrowseAllGridProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = (windowWidth - spacing.lg * 2 - GRID_GAP) / 2;

  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <PressableFeedback
          key={tile.id}
          accessibilityLabel={tile.title}
          haptic="selection"
          onPress={() => {
            onSelectQuery(tile.query);
          }}
          style={[
            styles.card,
            { width: cardWidth, backgroundColor: tile.backgroundColor },
          ]}
        >
          {/* Darkens the API-provided color toward the bottom of the card. */}
          <LinearGradient
            colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.45)']}
            style={StyleSheet.absoluteFill}
          />

          <TiltedArtwork imageKey={tile.imageKey} />

          <Text style={styles.title}>{tile.title}</Text>
        </PressableFeedback>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  card: {
    minHeight: 107,
    overflow: 'hidden',
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
