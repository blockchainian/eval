import { Alert, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, AssetKey } from '@/types/music';

export interface ClipPreviewButtonProps {
  clip: ArtistClip | undefined;
  previewImageKey: AssetKey;
}

export function ClipPreviewButton({
  clip,
  previewImageKey,
}: ClipPreviewButtonProps) {
  if (!clip) {
    return null;
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Preview clip: ${clip.title}`}
      hitSlop={6}
      onPress={() => Alert.alert(clip.title, clip.durationLabel)}
      style={styles.frame}
    >
      <Image
        source={IMAGE_ASSETS[previewImageKey]}
        contentFit="cover"
        accessible={false}
        style={styles.image}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 32,
    height: 40,
    padding: 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  image: {
    width: 24,
    height: 32,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
});
