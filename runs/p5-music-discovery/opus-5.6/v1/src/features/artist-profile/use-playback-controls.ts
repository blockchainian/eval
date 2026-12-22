import { useOptimisticMusicMutation } from '@/hooks/use-optimistic-music-mutation';
import { updatePlaybackState } from '@/lib/api/client';
import { patchPlayback } from '@/lib/api/music-cache';
import type {
  ArtistProfileResponse,
  PlaybackState,
  PlaybackUpdateInput,
} from '@/types/music';

function convertToPlaybackState({
  trackId,
  ...playbackFlags
}: PlaybackUpdateInput): Partial<PlaybackState> {
  return trackId === undefined
    ? playbackFlags
    : { ...playbackFlags, activeTrackId: trackId };
}

export function usePlaybackControls({
  playback,
  popularTracks,
}: Pick<ArtistProfileResponse, 'playback' | 'popularTracks'>) {
  const { mutate: updatePlayback } =
    useOptimisticMusicMutation<PlaybackUpdateInput>({
      sendRequest: updatePlaybackState,
      patchCache: (queryClient, playbackUpdate) =>
        patchPlayback(queryClient, convertToPlaybackState(playbackUpdate)),
    });

  function togglePlay(): void {
    if (playback.isPlaying) {
      updatePlayback({ isPlaying: false });
      return;
    }

    const trackId = playback.activeTrackId ?? popularTracks[0]?.id;
    if (trackId !== undefined) {
      updatePlayback({ trackId, isPlaying: true });
    }
  }

  function toggleTrack(trackId: string): void {
    const isTrackPlaying =
      playback.isPlaying && playback.activeTrackId === trackId;
    updatePlayback({ trackId, isPlaying: !isTrackPlaying });
  }

  function toggleShuffle(): void {
    updatePlayback({ shuffleEnabled: !playback.shuffleEnabled });
  }

  return { togglePlay, toggleTrack, toggleShuffle };
}
