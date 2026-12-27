import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseTileGridProps {
  tiles: BrowseCategoryTile[];
  tileHeight: number;
  onSelectQuery: (query: string) => void;
}

export function BrowseTileGrid({ tiles, tileHeight, onSelectQuery }: BrowseTileGridProps) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <HapticPressable
          key={tile.id}
          accessibilityLabel={tile.title}
          onPress={() => onSelectQuery(tile.query)}
          style={[styles.tile, { minHeight: tileHeight, backgroundColor: tile.backgroundColor }]}
        >
          <Text style={styles.tileTitle}>{tile.title}</Text>
          <Image source={IMAGE_ASSETS[tile.imageKey]} style={styles.tileArtwork} contentFit="cover" />
        </HapticPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    overflow: 'hidden',
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  tileTitle: {
    ...typography.tileTitle,
    lineHeight: 22,
    paddingTop: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: 56,
    paddingBottom: spacing.sm,
    color: colors.textPrimary,
  },
  tileArtwork: {
    position: 'absolute',
    top: '57%',
    right: -22,
    width: 68,
    height: 68,
    marginTop: -34,
    borderRadius: 2,
    transform: [{ rotate: '25deg' }],
  },
});
