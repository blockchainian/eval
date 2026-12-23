import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { AssetKey } from '@/types/music';

interface TiltedArtworkProps {
  imageKey: AssetKey;
}

/** Artwork tilted into the bottom-right corner; the parent card must clip it. */
export function TiltedArtwork({ imageKey }: TiltedArtworkProps) {
  return (
    <Image
      accessible={false}
      contentFit="cover"
      source={IMAGE_ASSETS[imageKey]}
      style={styles.artwork}
    />
  );
}

const styles = StyleSheet.create({
  artwork: {
    position: 'absolute',
    right: -14,
    bottom: -10,
    width: 64,
    height: 64,
    borderRadius: 4,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
});
