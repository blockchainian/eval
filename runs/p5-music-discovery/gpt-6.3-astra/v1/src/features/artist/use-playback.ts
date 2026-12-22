import { Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { selectionAsync } from 'expo-haptics';
import { updatePlaybackState } from '@/lib/api/client';
import type { ArtistProfileResponse } from '@/types/music';

export function usePlayback(artist: ArtistProfileResponse) {
  const client = useQueryClient();
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  const { mutate, isPending } = useMutation({
    mutationFn: updatePlaybackState,
    onMutate: () => {
      void selectionAsync();
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['artist', artist.slug] }),
    onError: () => Alert.alert('Unable to update playback.'),
  });

  function toggleTrack(trackId = activeTrackId ?? artist.popularTracks[0]?.id) {
    if (trackId) {
      mutate({ trackId, isPlaying: trackId !== activeTrackId || !isPlaying });
    }
  }

  function toggleShuffle() {
    mutate({ shuffleEnabled: !shuffleEnabled });
  }

  return { isPending, toggleTrack, toggleShuffle };
}
