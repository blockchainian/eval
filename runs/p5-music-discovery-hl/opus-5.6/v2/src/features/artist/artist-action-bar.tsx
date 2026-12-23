import { Share, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { createURL } from 'expo-linking';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { showClipPreview } from '@/features/artist/show-clip-preview';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';
import { showActionMenu } from '@/utils/show-action-menu';

interface ArtistActionBarProps {
  artist: ArtistProfileResponse;
  onToggleShuffle: () => void;
  onTogglePlay: () => void;
}

export function ArtistActionBar({
  artist,
  onToggleShuffle,
  onTogglePlay,
}: ArtistActionBarProps) {
  const followArtist = useFollowArtist(artist.slug);
  const { isPlaying, shuffleEnabled } = artist.playback;
  const previewClip =
    artist.clips.find((clip) => clip.imageKey === artist.clipPreviewImageKey) ?? artist.clips[0];

  const openArtistMenu = () => {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () => followArtist(!artist.isFollowing),
      },
      {
        label: 'Share',
        onSelect: () => {
          const profileUrl = createURL(`/search/artist/${artist.slug}`);
          // Dismissing or failing to open the share sheet needs no follow-up.
          Share.share({ url: profileUrl }).catch(() => undefined);
        },
      },
    ]);
  };

  return (
    <View style={styles.bar}>
      {previewClip && (
        <HapticPressable
          accessibilityLabel="Preview clip"
          hitSlop={6}
          onPress={() => showClipPreview(previewClip)}
          style={styles.clipPreview}
        >
          <Image
            accessible={false}
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clipImage}
            contentFit="cover"
          />
        </HapticPressable>
      )}

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />

      <IconButton
        icon="more"
        iconSize={18}
        color={colors.textPrimary}
        accessibilityLabel={`More options for ${artist.name}`}
        onPress={openArtistMenu}
        style={styles.menuButton}
      />

      <View style={styles.playbackControls}>
        <IconButton
          icon="shuffle"
          iconSize={24}
          color={shuffleEnabled ? colors.accent : colors.textSecondary}
          accessibilityLabel="Shuffle"
          selected={shuffleEnabled}
          onPress={onToggleShuffle}
        />
        <HapticPressable
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={onTogglePlay}
          style={styles.playButton}
        >
          <Icon name={isPlaying ? 'pause' : 'play'} size={18} color="#000000" />
        </HapticPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
  },
  clipPreview: {
    width: 32,
    height: 40,
    marginRight: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.clipOutline,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  clipImage: {
    flex: 1,
  },
  menuButton: {
    marginLeft: 14,
  },
  playbackControls: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  playButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
});
