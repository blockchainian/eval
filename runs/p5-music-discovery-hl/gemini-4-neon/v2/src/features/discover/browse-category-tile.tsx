import { StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { PressableScale } from '@/components/ui/pressable-scale';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { BrowseCategoryTile as BrowseCategoryTileModel } from '@/types/music';

export interface BrowseCategoryTileProps {
  tile: BrowseCategoryTileModel;
  tileHeight: number;
  artworkSize: number;
  onSelectTile: (query: string) => void;
  testID?: string;
}

export function BrowseCategoryTile({
  tile,
  tileHeight,
  artworkSize,
  onSelectTile,
  testID,
}: BrowseCategoryTileProps) {
  function handlePress() {
    triggerSelectionHaptic();
    onSelectTile(tile.query);
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${tile.title}`}
      onPress={handlePress}
      style={[
        styles.tile,
        {
          backgroundColor: tile.backgroundColor,
          height: tileHeight,
        },
      ]}
    >
      <Text style={styles.title} numberOfLines={2}>
        {tile.title}
      </Text>

      <Image
        source={IMAGE_ASSETS[tile.imageKey]}
        style={[
          styles.artwork,
          {
            width: artworkSize,
            height: artworkSize,
          },
        ]}
        contentFit="cover"
        accessible={false}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 12,
    paddingLeft: 12,
    paddingRight: 42,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    color: colors.textPrimary,
  },
  artwork: {
    position: 'absolute',
    right: -8,
    bottom: -6,
    borderRadius: radius.xs,
    transform: [{ rotate: '24deg' }],
  },
});
