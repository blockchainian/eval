import { StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ClipPreviewButton } from '@/features/artist-profile/clip-preview-button';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { showActionMenu } from '@/lib/action-menu';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistActionRowProps {
  artist: ArtistProfileResponse;
  onTogglePlayback: () => void;
  onToggleShuffle: () => void;
}

export function ArtistActionRow({
  artist,
  onTogglePlayback,
  onToggleShuffle,
}: ArtistActionRowProps) {
  const changeFollow = useFollowArtist();
  const { isPlaying, shuffleEnabled } = artist.playback;

  function toggleFollow() {
    changeFollow({ slug: artist.slug, isFollowing: !artist.isFollowing });
  }

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: toggleFollow,
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <View style={styles.cluster}>
        <ClipPreviewButton
          clip={artist.clips[0]}
          previewImageKey={artist.clipPreviewImageKey}
        />
        <FollowButton
          artistName={artist.name}
          isFollowing={artist.isFollowing}
          onToggleFollow={toggleFollow}
          style={styles.followPill}
        />
        <IconButton
          symbolName="ellipsis"
          tintColor={colors.textSecondary}
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={openArtistMenu}
        />
      </View>

      <View style={styles.cluster}>
        <View>
          <IconButton
            symbolName="shuffle"
            iconSize={24}
            tintColor={shuffleEnabled ? colors.accent : colors.textSecondary}
            accessibilityLabel="Shuffle"
            accessibilityState={{ selected: shuffleEnabled }}
            onPress={onToggleShuffle}
          />
          {shuffleEnabled ? <View style={styles.shuffleDot} /> : null}
        </View>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${artist.name}`}
          onPress={onTogglePlayback}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={22}
            tintColor={colors.onAccent}
            resizeMode="scaleAspectFit"
          />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  cluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  followPill: {
    minWidth: 72,
    minHeight: 32,
    borderRadius: 16,
  },
  shuffleDot: {
    position: 'absolute',
    bottom: 4,
    alignSelf: 'center',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    pointerEvents: 'none',
  },
  playButton: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24.5,
    backgroundColor: colors.accent,
  },
});
