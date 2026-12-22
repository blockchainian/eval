import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseTileCardProps {
  tile: BrowseCategoryTile;
  variant: 'compact' | 'tall';
  onPress: (tile: BrowseCategoryTile) => void;
}

export function BrowseTileCard({
  tile,
  variant,
  onPress,
}: BrowseTileCardProps) {
  const isTall = variant === 'tall';

  return (
    <PressableScale
      testID={`browse-tile-${tile.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${tile.title}`}
      containerStyle={styles.pressable}
      style={[
        styles.card,
        isTall ? styles.tallCard : styles.compactCard,
        { backgroundColor: tile.backgroundColor },
      ]}
      onPress={() => {
        triggerSelectionHaptic();
        onPress(tile);
      }}
    >
      {isTall ? (
        <LinearGradient
          colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.38)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      <Text
        style={[styles.title, isTall ? styles.tallTitle : styles.compactTitle]}
        numberOfLines={2}
      >
        {tile.title}
      </Text>

      <View
        style={[
          styles.artworkFrame,
          isTall ? styles.tallArtworkFrame : styles.compactArtworkFrame,
        ]}
        pointerEvents="none"
      >
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={styles.artwork}
          contentFit="cover"
          transition={150}
        />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  card: {
    width: '100%',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    paddingTop: 10,
    paddingLeft: 12,
    paddingRight: 52,
  },
  compactCard: {
    height: 66,
  },
  tallCard: {
    height: 107,
    paddingTop: 12,
    paddingRight: 58,
  },
  title: {
    color: colors.textPrimary,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  compactTitle: {
    fontSize: 15,
    lineHeight: 19,
  },
  tallTitle: {
    fontSize: 16,
    lineHeight: 20,
  },
  artworkFrame: {
    position: 'absolute',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    transform: [{ rotate: '25deg' }],
  },
  compactArtworkFrame: {
    width: 64,
    height: 64,
    right: -12,
    bottom: -10,
  },
  tallArtworkFrame: {
    width: 68,
    height: 68,
    right: -10,
    bottom: -6,
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
});
