import { StyleSheet, Text } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { openSearchResultsFor } from '@/features/search-home/open-search-results';
import { TiltedArtwork } from '@/features/search-home/tilted-artwork';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface StartBrowsingCardProps {
  tile: BrowseCategoryTile;
}

export function StartBrowsingCard({ tile }: StartBrowsingCardProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={tile.title}
      onPress={() => openSearchResultsFor(tile.query)}
      style={[styles.card, { backgroundColor: tile.backgroundColor }]}
    >
      <TiltedArtwork imageKey={tile.imageKey} size={64} />
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>
        {tile.title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: 66,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  title: {
    maxWidth: '70%',
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
