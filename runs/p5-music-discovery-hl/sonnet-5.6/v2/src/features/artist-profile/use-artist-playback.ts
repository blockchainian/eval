import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { updatePlaybackState } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import type { ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

export function useArtistPlayback(artist: ArtistProfileResponse) {
  const queryClient = useQueryClient();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;

  const playbackUpdate = useMutation({
    mutationFn: updatePlaybackState,
    onSuccess: (playback) => {
      queryClient.setQueryData<ArtistProfileResponse>(queryKeys.artist(artist.slug), (cachedArtist) =>
        cachedArtist ? { ...cachedArtist, playback } : cachedArtist,
      );
    },
    onError: (error) => Alert.alert('Could not update playback', error.message),
  });

  function sendPlaybackUpdate(update: PlaybackUpdateInput) {
    if (!playbackUpdate.isPending) {
      playbackUpdate.mutate(update);
    }
  }

  function toggleShuffle() {
    sendPlaybackUpdate({ shuffleEnabled: !shuffleEnabled });
  }

  function togglePlay() {
    if (activeTrackId === null) {
      sendPlaybackUpdate({ trackId: artist.popularTracks[0]?.id, isPlaying: true });
    } else {
      sendPlaybackUpdate({ isPlaying: !isPlaying });
    }
  }

  function selectTrack(trackId: string) {
    if (trackId === activeTrackId) {
      sendPlaybackUpdate({ isPlaying: !isPlaying });
    } else {
      sendPlaybackUpdate({ trackId, isPlaying: true });
    }
  }

  return { activeTrackId, isPlaying, shuffleEnabled, toggleShuffle, togglePlay, selectTrack };
}
