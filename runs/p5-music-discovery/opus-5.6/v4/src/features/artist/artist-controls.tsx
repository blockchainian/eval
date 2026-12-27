import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { FollowButton } from '@/components/library/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { MoreIcon, PauseIcon, PlayIcon, ShuffleIcon } from '@/components/ui/icons';
import { showClipPreview } from '@/features/artist/clip-preview';
import { useFollowMutation, usePlaybackMutation } from '@/hooks/use-catalog-mutations';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistControlsProps {
  artist: ArtistProfileResponse;
}

export function ArtistControls({ artist }: ArtistControlsProps) {
  return (
    <View style={styles.controls}>
      <ClipThumbnail artist={artist} />
      <FollowButton artist={artist} />
      <ArtistMenuButton artist={artist} />

      <View style={styles.spacer} />

      <PlaybackButtons artist={artist} />
    </View>
  );
}

function ClipThumbnail({ artist }: ArtistControlsProps) {
  const previewClip = artist.clips[0];
  if (!previewClip) {
    return null;
  }

  return (
    <HapticPressable
      accessibilityLabel="Preview clip"
      hitSlop={6}
      onPress={() => showClipPreview(previewClip)}
      style={styles.clipThumbnail}
    >
      <Image
        source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
        style={styles.clipImage}
        contentFit="cover"
      />
    </HapticPressable>
  );
}

function ArtistMenuButton({ artist }: ArtistControlsProps) {
  const { mutate: updateFollow } = useFollowMutation();
  const { slug, name, isFollowing } = artist;

  const openArtistMenu = () => {
    showActionMenu(name, [
      {
        label: isFollowing ? `Unfollow ${name}` : `Follow ${name}`,
        onSelect: () => updateFollow({ slug, isFollowing: !isFollowing }),
      },
    ]);
  };

  return (
    <HapticPressable
      accessibilityLabel={`More options for ${name}`}
      onPress={openArtistMenu}
      style={styles.menuButton}
    >
      <MoreIcon size={23} color={colors.textPrimary} />
    </HapticPressable>
  );
}

function PlaybackButtons({ artist }: ArtistControlsProps) {
  const { mutate: updatePlayback } = usePlaybackMutation();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  const togglePlaying = () => {
    updatePlayback({
      trackId: activeTrackId ?? artist.popularTracks[0]?.id,
      isPlaying: !isPlaying,
    });
  };

  return (
    <>
      <HapticPressable
        accessibilityLabel="Shuffle"
        accessibilityState={{ selected: shuffleEnabled }}
        onPress={() => updatePlayback({ shuffleEnabled: !shuffleEnabled })}
        style={styles.shuffleButton}
      >
        <ShuffleIcon size={24} color={shuffleEnabled ? colors.accent : colors.textSecondary} />
      </HapticPressable>

      <HapticPressable
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        onPress={togglePlaying}
        style={styles.playButton}
      >
        {isPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
      </HapticPressable>
    </>
  );
}

const styles = StyleSheet.create({
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  clipThumbnail: {
    width: 32,
    height: 40,
    marginRight: spacing.xxl,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#A7A7A7',
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  clipImage: {
    flex: 1,
  },
  menuButton: {
    width: 44,
    height: 44,
    marginLeft: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
  shuffleButton: {
    width: 44,
    height: 44,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
});
