import { Alert, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ClipPreviewButtonProps {
  artist: Pick<ArtistProfileResponse, 'name' | 'clips' | 'clipPreviewImageKey'>;
}

export function ClipPreviewButton({ artist }: ClipPreviewButtonProps) {
  function showClipPreview() {
    const [featuredClip] = artist.clips;
    if (featuredClip) {
      Alert.alert(featuredClip.title, featuredClip.durationLabel);
    } else {
      Alert.alert(artist.name, 'No clips yet.');
    }
  }

  return (
    <FeedbackPressable
      accessibilityLabel={`Preview clip from ${artist.name}`}
      hapticFeedback="selection"
      hitSlop={{ top: 2, right: 6, bottom: 2, left: 6 }}
      onPress={showClipPreview}
      style={styles.frame}
    >
      <Image
        source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
        style={styles.thumbnail}
        contentFit="cover"
      />
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 32,
    height: 40,
    padding: 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  thumbnail: {
    width: 24,
    height: 32,
    borderRadius: 3,
    borderCurve: 'continuous',
  },
});
