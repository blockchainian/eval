import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { AssetKey } from '@/types/music';

export interface TiltedArtworkProps {
  imageKey: AssetKey;
  size: number;
}

/** Decorative cover tilted into the bottom-right corner; the parent card clips it. */
export function TiltedArtwork({ imageKey, size }: TiltedArtworkProps) {
  return (
    <View
      accessibilityElementsHidden
      style={[styles.tilt, { width: size, height: size }]}
    >
      <Image
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        style={styles.artwork}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tilt: {
    position: 'absolute',
    right: -16,
    bottom: -10,
    borderRadius: 4,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
    transform: [{ rotate: '25deg' }],
  },
  artwork: {
    flex: 1,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
});
