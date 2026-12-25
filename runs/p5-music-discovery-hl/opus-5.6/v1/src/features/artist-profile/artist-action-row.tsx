import { StyleSheet, View } from 'react-native';
import { FollowButton } from '@/components/catalog/follow-button';
import { OverflowButton } from '@/components/catalog/overflow-button';
import { ClipPreviewButton } from '@/features/artist-profile/clip-preview-button';
import { PlaybackControls } from '@/features/artist-profile/playback-controls';
import { useFollowArtist } from '@/hooks/use-catalog-mutations';
import { showActionMenu } from '@/lib/native/action-menu';
import { colors, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export function ArtistActionRow({ artist }: { artist: ArtistProfileResponse }) {
  const followArtist = useFollowArtist();

  const previewClip =
    artist.clips.find((clip) => clip.imageKey === artist.clipPreviewImageKey) ?? artist.clips[0];

  function openArtistMenu() {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () =>
          followArtist.mutate({ slug: artist.slug, isFollowing: !artist.isFollowing }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      {previewClip ? (
        <ClipPreviewButton clip={previewClip} imageKey={artist.clipPreviewImageKey} />
      ) : null}

      <View style={styles.artistActions}>
        <FollowButton
          artistSlug={artist.slug}
          artistName={artist.name}
          isFollowing={artist.isFollowing}
        />
        <OverflowButton
          testID="artist-overflow"
          subject={artist.name}
          color={colors.textPrimary}
          onPress={openArtistMenu}
        />
      </View>

      <PlaybackControls
        artistName={artist.name}
        playback={artist.playback}
        firstTrackId={artist.popularTracks[0]?.id ?? null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.xxl,
  },
  artistActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
});
