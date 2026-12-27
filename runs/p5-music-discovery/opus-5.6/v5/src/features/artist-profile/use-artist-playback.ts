import { Alert } from 'react-native';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackState,
} from '@/types/music';

/** Controls the playback state embedded in an artist's cached profile. */
export function useArtistPlayback(artist: ArtistProfileResponse) {
  const queryClient = useQueryClient();
  const artistSlug = artist.slug;
  const mutationKey = ['playback'];

  const { mutate: updatePlayback } = useMutation({
    mutationKey,
    // Rapid taps on the playback controls reach the server in order.
    scope: { id: mutationKey.join(':') },
    mutationFn: ({ activeTrackId, ...playback }: Partial<PlaybackState>) =>
      updatePlaybackState({ ...playback, trackId: activeTrackId }),
    onMutate: async (playbackPatch) => {
      const artistKey = queryKeys.artist(artistSlug);
      await queryClient.cancelQueries({ queryKey: artistKey });

      const previousPlayback =
        queryClient.getQueryData<ArtistProfileResponse>(artistKey)?.playback;
      patchCachedPlayback(queryClient, artistSlug, playbackPatch);

      return { previousPlayback };
    },
    onError: (_error, playbackPatch, context) => {
      // Restore only the fields this update changed; later taps own the rest.
      const restoredFields = Object.entries(
        context?.previousPlayback ?? {},
      ).filter(([field]) => field in playbackPatch);
      patchCachedPlayback(
        queryClient,
        artistSlug,
        Object.fromEntries(restoredFields),
      );

      Alert.alert('Unable to update playback', 'Please try again.');
    },
    onSettled: async () => {
      const isLastPendingUpdate = queryClient.isMutating({ mutationKey }) === 1;
      if (!isLastPendingUpdate) {
        return;
      }

      await queryClient.invalidateQueries({
        queryKey: queryKeys.artist(artistSlug),
      });
    },
  });

  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  const togglePlayback = () => {
    const firstTrack = artist.popularTracks.find((track) => track.rank === 1);

    updatePlayback({
      activeTrackId: activeTrackId ?? firstTrack?.id,
      isPlaying: !isPlaying,
    });
  };

  const toggleTrack = (track: ArtistPopularTrack) => {
    updatePlayback(
      track.id === activeTrackId
        ? { isPlaying: !isPlaying }
        : { activeTrackId: track.id, isPlaying: true },
    );
  };

  const toggleShuffle = () => {
    updatePlayback({ shuffleEnabled: !shuffleEnabled });
  };

  return { togglePlayback, toggleTrack, toggleShuffle };
}

function patchCachedPlayback(
  queryClient: QueryClient,
  artistSlug: string,
  playbackPatch: Partial<PlaybackState>,
): void {
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(artistSlug),
    (artist) =>
      artist && {
        ...artist,
        playback: { ...artist.playback, ...playbackPatch },
      },
  );
}
