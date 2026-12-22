import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius } from '@/theme';
import type { ArtistClip } from '@/types/music';

export interface ClipRowProps {
  clip: ArtistClip;
  onPress: (clip: ArtistClip) => void;
}

export function ClipRow({ clip, onPress }: ClipRowProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Play clip ${clip.title}, ${clip.durationLabel}`}
      onPress={() => onPress(clip)}
    >
      <MediaRow
        leading={
          <Image
            source={IMAGE_ASSETS[clip.imageKey]}
            contentFit="cover"
            accessible={false}
            style={styles.thumb}
          />
        }
        title={clip.title}
        subtitle={clip.durationLabel}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  thumb: {
    width: 48,
    height: 64,
    borderRadius: radius.xs,
    backgroundColor: colors.surface,
  },
});
