import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
} from '@/types/music';

const PLAYBACK_MUTATION_KEY = ['update-playback'];

function applyPlaybackUpdate(
  playback: PlaybackState,
  update: PlaybackUpdateInput,
): PlaybackState {
  return {
    activeTrackId: update.trackId === undefined ? playback.activeTrackId : update.trackId,
    isPlaying: update.isPlaying ?? playback.isPlaying,
    shuffleEnabled: update.shuffleEnabled ?? playback.shuffleEnabled,
  };
}

/** Playback actions for an artist's popular tracks, applied optimistically. */
export function useArtistPlayback({ popularTracks, playback }: ArtistProfileResponse) {
  const queryClient = useQueryClient();

  const setCachedPlayback = (
    getNextPlayback: (currentPlayback: PlaybackState) => PlaybackState,
  ) => {
    queryClient.setQueriesData<ArtistProfileResponse>(
      { queryKey: queryKeys.allArtists },
      (artist) => artist && { ...artist, playback: getNextPlayback(artist.playback) },
    );
  };

  const { mutate: updatePlayback } = useMutation({
    mutationKey: PLAYBACK_MUTATION_KEY,
    scope: { id: 'update-playback' },
    mutationFn: updatePlaybackState,
    onMutate: async (update: PlaybackUpdateInput) => {
      setCachedPlayback((currentPlayback) => applyPlaybackUpdate(currentPlayback, update));

      // A response already in flight would overwrite the new state.
      await queryClient.cancelQueries({ queryKey: queryKeys.allArtists });

      return { previousPlayback: playback };
    },
    onError: (error, _update, context) => {
      if (context) {
        setCachedPlayback(() => context.previousPlayback);
      }
      Alert.alert('Couldn’t update playback', error.message);
    },
    onSettled: () => {
      const isLastPendingMutation =
        queryClient.isMutating({ mutationKey: PLAYBACK_MUTATION_KEY }) === 1;

      if (isLastPendingMutation) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.allArtists });
      }
    },
  });

  const togglePlay = () => {
    if (playback.isPlaying) {
      updatePlayback({ isPlaying: false });
      return;
    }

    if (playback.activeTrackId !== null) {
      updatePlayback({ isPlaying: true });
      return;
    }

    const firstTrack = popularTracks[0];
    if (firstTrack) {
      updatePlayback({ trackId: firstTrack.id, isPlaying: true });
    }
  };

  const toggleTrack = (trackId: string) => {
    const isActiveTrack = trackId === playback.activeTrackId;
    updatePlayback({ trackId, isPlaying: isActiveTrack ? !playback.isPlaying : true });
  };

  const toggleShuffle = () => {
    updatePlayback({ shuffleEnabled: !playback.shuffleEnabled });
  };

  return { togglePlay, toggleTrack, toggleShuffle };
}
