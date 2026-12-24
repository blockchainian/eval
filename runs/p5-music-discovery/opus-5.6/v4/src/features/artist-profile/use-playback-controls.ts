import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { playErrorHaptic, playImpactHaptic } from '@/lib/haptics';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';

const PLAYBACK_MUTATION_KEY = ['update-playback'];

function mergePlaybackIntoCache(
  queryClient: QueryClient,
  slug: string,
  playbackChange: Partial<PlaybackState>,
) {
  queryClient.setQueryData<ArtistProfileResponse>(
    queryKeys.artist(slug),
    (artist) =>
      artist && {
        ...artist,
        playback: { ...artist.playback, ...playbackChange },
      },
  );
}

/** Plays, pauses and shuffles an artist's popular tracks through the API. */
export function usePlaybackControls(artist: ArtistProfileResponse) {
  const queryClient = useQueryClient();
  const { slug, playback, popularTracks } = artist;

  const { mutate } = useMutation({
    mutationKey: PLAYBACK_MUTATION_KEY,
    scope: { id: 'update-playback' },
    mutationFn: ({ activeTrackId, ...playbackFlags }: Partial<PlaybackState>) =>
      updatePlaybackState({ trackId: activeTrackId, ...playbackFlags }),
    onMutate: async (playbackChange) => {
      playImpactHaptic();
      await queryClient.cancelQueries({ queryKey: queryKeys.artist(slug) });
      const previousPlayback = queryClient.getQueryData<ArtistProfileResponse>(
        queryKeys.artist(slug),
      )?.playback;
      mergePlaybackIntoCache(queryClient, slug, playbackChange);

      return { previousPlayback };
    },
    onError: (_error, _playbackChange, context) => {
      playErrorHaptic();
      if (context?.previousPlayback) {
        mergePlaybackIntoCache(queryClient, slug, context.previousPlayback);
      }
    },
    onSettled: () => {
      // Refetch once, after the last queued change, so no stale state shows.
      if (queryClient.isMutating({ mutationKey: PLAYBACK_MUTATION_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
      }
    },
  });

  function togglePlayback() {
    if (playback.activeTrackId !== null) {
      mutate({ isPlaying: !playback.isPlaying });
      return;
    }

    const firstTrack = popularTracks[0];
    if (firstTrack) {
      mutate({ activeTrackId: firstTrack.id, isPlaying: true });
    }
  }

  function toggleTrack(trackId: string) {
    if (trackId === playback.activeTrackId) {
      mutate({ isPlaying: !playback.isPlaying });
    } else {
      mutate({ activeTrackId: trackId, isPlaying: true });
    }
  }

  function toggleShuffle() {
    mutate({ shuffleEnabled: !playback.shuffleEnabled });
  }

  return { togglePlayback, toggleTrack, toggleShuffle };
}
