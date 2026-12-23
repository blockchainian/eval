import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { showClipPreview } from '@/features/artist/show-clip-preview';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { layout, radius } from '@/theme';
import type { ArtistClip } from '@/types/music';

interface ClipRowProps {
  clip: ArtistClip;
}

export function ClipRow({ clip }: ClipRowProps) {
  const thumbnail = (
    <Image
      accessible={false}
      source={IMAGE_ASSETS[clip.imageKey]}
      style={styles.thumbnail}
      contentFit="cover"
    />
  );

  return (
    <HapticPressable
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={() => showClipPreview(clip)}
      style={styles.row}
    >
      <MediaRow artwork={thumbnail} title={clip.title} subtitle={clip.durationLabel} />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: layout.screenPadding,
  },
  thumbnail: {
    width: layout.mediaSize,
    height: 64,
    borderRadius: radius.xs,
  },
});
