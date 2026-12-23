import * as Haptics from 'expo-haptics';
import { useOptimisticCatalogMutation } from '@/hooks/use-optimistic-catalog-mutation';
import { updatePlaybackState } from '@/lib/api/client';
import { writePlaybackState } from '@/lib/query/catalog-cache';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';

/** Playback controls for one artist, backed by the global playback state. */
export function useArtistPlayback({
  playback,
  popularTracks,
}: ArtistProfileResponse) {
  const { mutate } = useOptimisticCatalogMutation<PlaybackState>({
    sendState: ({ activeTrackId, isPlaying, shuffleEnabled }) =>
      updatePlaybackState({ trackId: activeTrackId, isPlaying, shuffleEnabled }),
    writeStateToCache: writePlaybackState,
  });

  function changePlayback(change: Partial<PlaybackState>) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    mutate({ previousState: playback, nextState: { ...playback, ...change } });
  }

  function togglePlayback() {
    changePlayback({
      isPlaying: !playback.isPlaying,
      activeTrackId: playback.activeTrackId ?? popularTracks[0]?.id ?? null,
    });
  }

  function toggleShuffle() {
    changePlayback({ shuffleEnabled: !playback.shuffleEnabled });
  }

  function toggleTrack(trackId: string) {
    const isTrackPlaying =
      playback.isPlaying && playback.activeTrackId === trackId;
    changePlayback({ activeTrackId: trackId, isPlaying: !isTrackPlaying });
  }

  return { togglePlayback, toggleShuffle, toggleTrack };
}
