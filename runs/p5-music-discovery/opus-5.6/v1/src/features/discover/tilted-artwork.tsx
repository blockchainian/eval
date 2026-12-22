import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { AssetKey } from '@/types/music';

export interface TiltedArtworkProps {
  imageKey: AssetKey;
}

/** Sits in the bottom-right corner of a card that clips its overflow. */
export function TiltedArtwork({ imageKey }: TiltedArtworkProps) {
  return (
    <Image
      source={IMAGE_ASSETS[imageKey]}
      style={styles.artwork}
      contentFit="cover"
    />
  );
}

const styles = StyleSheet.create({
  artwork: {
    position: 'absolute',
    right: -14,
    bottom: -8,
    width: 64,
    height: 64,
    borderRadius: 4,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
});
