import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export interface BrowseCategoryCardProps {
  tile: BrowseCategoryTile;
  variant: 'compact' | 'tall';
  onPress: (tile: BrowseCategoryTile) => void;
}

export function BrowseCategoryCard({
  tile,
  variant,
  onPress,
}: BrowseCategoryCardProps) {
  const reducedMotion = useReducedMotion();
  const isTall = variant === 'tall';

  const handlePress = () => {
    triggerSelectionHaptic();
    onPress(tile);
  };

  return (
    <Pressable
      testID={`browse-tile-${tile.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${tile.title}`}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.card,
        isTall ? styles.tallCard : styles.compactCard,
        { backgroundColor: tile.backgroundColor },
        pressed && styles.pressed,
        pressed && !reducedMotion && styles.pressedScale,
      ]}
    >
      {isTall ? (
        <LinearGradient
          colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.34)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <View
        style={[
          styles.artworkWrapper,
          isTall ? styles.tallArtworkWrapper : styles.compactArtworkWrapper,
        ]}
        pointerEvents="none"
      >
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={isTall ? styles.tallArtwork : styles.compactArtwork}
          contentFit="cover"
        />
      </View>

      <Text
        style={[styles.title, isTall ? styles.tallTitle : styles.compactTitle]}
        numberOfLines={2}
      >
        {tile.title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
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
  },
  pressed: {
    opacity: 0.84,
  },
  pressedScale: {
    transform: [{ scale: 0.98 }],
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
  artworkWrapper: {
    position: 'absolute',
    transform: [{ rotate: '25deg' }],
    borderRadius: 4,
    overflow: 'hidden',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  compactArtworkWrapper: {
    right: -12,
    bottom: -8,
  },
  tallArtworkWrapper: {
    right: -10,
    bottom: -6,
  },
  compactArtwork: {
    width: 64,
    height: 64,
  },
  tallArtwork: {
    width: 68,
    height: 68,
  },
});
