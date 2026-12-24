import { StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { openSearchResultsFor } from '@/features/search-home/open-search-results';
import { TiltedArtwork } from '@/features/search-home/tilted-artwork';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

const TILE_SHADE = 'rgba(0, 0, 0, 0.45)';

export interface BrowseAllCardProps {
  tile: BrowseCategoryTile;
}

export function BrowseAllCard({ tile }: BrowseAllCardProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={tile.title}
      onPress={() => openSearchResultsFor(tile.query)}
      style={[styles.card, { backgroundColor: tile.backgroundColor }]}
    >
      <LinearGradient
        colors={[colors.scrimTransparent, TILE_SHADE]}
        style={StyleSheet.absoluteFill}
      />
      <TiltedArtwork imageKey={tile.imageKey} size={76} />
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>
        {tile.title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minHeight: 107,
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
