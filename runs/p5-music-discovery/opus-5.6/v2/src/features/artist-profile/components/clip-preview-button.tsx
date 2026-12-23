import { Image } from 'expo-image';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistClip, AssetKey } from '@/types/music';

export interface ClipPreviewButtonProps {
  imageKey: AssetKey;
  clip: ArtistClip | undefined;
}

export function ClipPreviewButton({ imageKey, clip }: ClipPreviewButtonProps) {
  function showClipPreview() {
    if (clip) {
      Alert.alert(clip.title, clip.durationLabel);
    } else {
      Alert.alert('No clips yet');
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Preview clip"
      hitSlop={6}
      onPress={showClipPreview}
      style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
    >
      <Image
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        style={styles.thumbnail}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 32,
    height: 40,
    padding: 2,
    borderWidth: 2,
    borderColor: colors.textMuted,
    borderRadius: spacing.sm,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.6,
  },
  thumbnail: {
    width: 24,
    height: 32,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
});
