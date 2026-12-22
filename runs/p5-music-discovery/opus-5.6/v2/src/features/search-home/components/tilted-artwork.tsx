import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { AssetKey } from '@/types/music';

export interface TiltedArtworkProps {
  imageKey: AssetKey;
  size: number;
}

/** Artwork leaning out of the bottom-right corner; the card clips it. */
export function TiltedArtwork({ imageKey, size }: TiltedArtworkProps) {
  return (
    <Image
      accessible={false}
      source={IMAGE_ASSETS[imageKey]}
      contentFit="cover"
      style={[
        styles.artwork,
        { width: size, height: size, right: -size * 0.22, bottom: -size * 0.1 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  artwork: {
    position: 'absolute',
    borderRadius: 4,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
});
