import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { showClipPreview } from '@/features/artist-profile/show-clip-preview';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, AssetKey } from '@/types/music';

export interface ClipPreviewButtonProps {
  clip: ArtistClip;
  imageKey: AssetKey;
}

export function ClipPreviewButton({ clip, imageKey }: ClipPreviewButtonProps) {
  return (
    <HapticPressable
      testID="clip-preview"
      accessibilityLabel={`Preview clip ${clip.title}`}
      hitSlop={6}
      onPress={() => showClipPreview(clip)}
      style={styles.frame}
    >
      <Image source={IMAGE_ASSETS[imageKey]} style={styles.thumbnail} contentFit="cover" />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  thumbnail: {
    flex: 1,
  },
});
