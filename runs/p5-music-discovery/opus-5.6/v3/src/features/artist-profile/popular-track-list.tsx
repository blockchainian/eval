import { StyleSheet, Text, View } from 'react-native';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { colors, spacing, typography } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

interface PopularTrackListProps {
  tracks: ArtistPopularTrack[];
  playback: PlaybackState;
  onToggleTrackPlayback: (trackId: string) => void;
}

export function PopularTrackList({
  tracks,
  playback,
  onToggleTrackPlayback,
}: PopularTrackListProps) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        Popular
      </Text>

      {tracks.map((track) => (
        <PopularTrackRow
          key={track.id}
          track={track}
          isActivelyPlaying={
            playback.isPlaying && playback.activeTrackId === track.id
          }
          onTogglePlayback={() => {
            onToggleTrackPlayback(track.id);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    color: colors.textPrimary,
  },
});
