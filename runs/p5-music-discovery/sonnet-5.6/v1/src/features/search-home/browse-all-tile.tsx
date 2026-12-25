import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

interface BrowseAllTileProps {
  tile: BrowseCategoryTile;
  onPress: () => void;
}

export function BrowseAllTile({ tile, onPress }: BrowseAllTileProps) {
  return (
    <HapticPressable haptic style={styles.tile} accessibilityLabel={tile.title} onPress={onPress}>
      {/* Fades the API color toward the canvas from top to bottom */}
      <LinearGradient
        colors={[tile.backgroundColor, colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={styles.artwork} contentFit="cover" />
      <Text style={styles.title}>{tile.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '48%',
    minHeight: 107,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  artwork: {
    position: 'absolute',
    right: -14,
    bottom: -4,
    width: 72,
    height: 72,
    borderRadius: spacing.xs,
    transform: [{ rotate: '25deg' }],
  },
  title: {
    maxWidth: '80%',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
