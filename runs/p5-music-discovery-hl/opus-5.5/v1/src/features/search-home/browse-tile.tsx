import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseTileProps {
  tile: BrowseCategoryTile;
  size: 'compact' | 'large';
  onPress: (tile: BrowseCategoryTile) => void;
}

export function BrowseTile({ tile, size, onPress }: BrowseTileProps) {
  const isLarge = size === 'large';

  return (
    <Tappable
      testID={`browse-tile-${tile.id}`}
      accessibilityRole="button"
      accessibilityLabel={tile.title}
      hitSlop={0}
      pressedOpacity={0.8}
      onPress={() => onPress(tile)}
      style={[
        styles.tile,
        isLarge ? styles.large : styles.compact,
        { backgroundColor: tile.backgroundColor },
      ]}
    >
      <View style={isLarge ? styles.largeArtFrame : styles.compactArtFrame}>
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={styles.art}
          contentFit="cover"
          accessible={false}
        />
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {tile.title}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    padding: spacing.sm,
  },
  compact: {
    minHeight: 64,
  },
  large: {
    minHeight: 106,
  },
  title: {
    ...typography.tileTitle,
    color: colors.textPrimary,
    maxWidth: '72%',
  },
  compactArtFrame: {
    position: 'absolute',
    width: 56,
    height: 56,
    right: -4,
    top: 6,
    transform: [{ rotate: '25deg' }],
    borderRadius: radius.xs,
    overflow: 'hidden',
  },
  largeArtFrame: {
    position: 'absolute',
    width: 76,
    height: 76,
    right: -12,
    top: 30,
    transform: [{ rotate: '25deg' }],
    borderRadius: radius.xs,
    overflow: 'hidden',
  },
  art: {
    width: '100%',
    height: '100%',
  },
});
