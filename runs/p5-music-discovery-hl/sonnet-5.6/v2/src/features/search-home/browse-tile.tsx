import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

interface TileProps {
  tile: BrowseCategoryTile;
  onPress: () => void;
}

// Artwork assets are upright crops; the reference shows them tilted near the bottom-right corner.
export function StartBrowsingTile({ tile, onPress }: TileProps) {
  return (
    <HapticPressable
      accessibilityLabel={tile.title}
      onPress={onPress}
      style={[styles.tile, styles.shortTile, { backgroundColor: tile.backgroundColor }]}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.artwork, styles.shortArtwork]} />
      <Text style={styles.title}>{tile.title}</Text>
    </HapticPressable>
  );
}

export function BrowseAllTile({ tile, onPress }: TileProps) {
  return (
    <HapticPressable
      accessibilityLabel={tile.title}
      onPress={onPress}
      style={[styles.tile, styles.tallTile, { backgroundColor: tile.backgroundColor }]}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.artwork, styles.tallArtwork]} />
      <LinearGradient
        colors={[
          'rgba(20,17,21,0)',
          'rgba(20,17,21,0.31)',
          'rgba(20,17,21,0.82)',
          'rgba(20,17,21,0.82)',
        ]}
        locations={[0.2, 0.48, 0.82, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={[styles.title, styles.wrappedTitle]}>{tile.title}</Text>
    </HapticPressable>
  );
}

const ARTWORK_SIZE = 56;

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    overflow: 'hidden',
    paddingTop: 8,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  shortTile: {
    minHeight: 64.3,
  },
  tallTile: {
    minHeight: 105,
  },
  artwork: {
    position: 'absolute',
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    transform: [{ rotate: '25deg' }],
  },
  shortArtwork: {
    right: 19 - ARTWORK_SIZE / 2,
    top: 37.7 - ARTWORK_SIZE / 2,
  },
  tallArtwork: {
    right: 19 - ARTWORK_SIZE / 2,
    top: 61 - ARTWORK_SIZE / 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  wrappedTitle: {
    maxWidth: 120,
  },
});
