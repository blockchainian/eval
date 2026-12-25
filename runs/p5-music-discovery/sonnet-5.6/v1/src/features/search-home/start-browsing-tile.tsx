import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

interface StartBrowsingTileProps {
  tile: BrowseCategoryTile;
  onPress: () => void;
}

export function StartBrowsingTile({ tile, onPress }: StartBrowsingTileProps) {
  return (
    <HapticPressable
      haptic
      style={[styles.tile, { backgroundColor: tile.backgroundColor }]}
      accessibilityLabel={tile.title}
      onPress={onPress}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={styles.artwork} contentFit="cover" />
      <Text style={styles.title}>{tile.title}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '48%',
    minHeight: 66,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  artwork: {
    position: 'absolute',
    right: -12,
    bottom: -6,
    width: 64,
    height: 64,
    borderRadius: spacing.xs,
    transform: [{ rotate: '25deg' }],
  },
  title: {
    maxWidth: '72%',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
