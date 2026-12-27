import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

type BrowseTileHeight = 'short' | 'tall';

export interface BrowseSectionProps {
  title: string;
  tiles: BrowseCategoryTile[];
  tileHeight: BrowseTileHeight;
}

export function BrowseSection({
  title,
  tiles,
  tileHeight,
}: BrowseSectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>

      <View style={styles.tileGrid}>
        {tiles.map((tile) => (
          <BrowseTile key={tile.id} tile={tile} tileHeight={tileHeight} />
        ))}
      </View>
    </View>
  );
}

interface BrowseTileProps {
  tile: BrowseCategoryTile;
  tileHeight: BrowseTileHeight;
}

function BrowseTile({ tile, tileHeight }: BrowseTileProps) {
  const isTall = tileHeight === 'tall';

  return (
    <HapticPressable
      accessibilityLabel={tile.title}
      onPress={() =>
        router.push({ pathname: '/search/results', params: { q: tile.query } })
      }
      style={[
        styles.tile,
        isTall ? styles.tallTile : styles.shortTile,
        { backgroundColor: tile.backgroundColor },
      ]}
    >
      <Image
        contentFit="cover"
        source={IMAGE_ASSETS[tile.imageKey]}
        style={[
          styles.artwork,
          isTall ? styles.tallTileArtwork : styles.shortTileArtwork,
        ]}
      />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  tile: {
    // A basis above one third keeps two tiles per row, which then share it.
    flexBasis: '40%',
    flexGrow: 1,
    padding: spacing.sm,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  shortTile: {
    minHeight: 64,
  },
  tallTile: {
    minHeight: 106,
  },
  tileTitle: {
    ...typography.tileTitle,
    // Fits "2025 in Music" on one line while wrapping longer titles.
    maxWidth: 112,
    color: colors.textPrimary,
  },
  artwork: {
    position: 'absolute',
    right: -13.5,
    width: 60,
    height: 60,
    borderRadius: radius.xs,
    transform: [{ rotate: '25deg' }],
  },
  shortTileArtwork: {
    top: 7.5,
  },
  tallTileArtwork: {
    top: 39,
  },
});
