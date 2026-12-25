import { StyleSheet, Text, View } from 'react-native';
import { StatusMessage } from '@/components/ui/status-message';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { useSaveItem } from '@/hooks/use-save-item';
import { colors, spacing, typography } from '@/theme';
import type { ArtistPopularTrack, PlaybackState } from '@/types/music';

export interface PopularTracksSectionProps {
  tracks: ArtistPopularTrack[];
  playback: PlaybackState;
  onToggleTrack: (trackId: string) => void;
}

export function PopularTracksSection({
  tracks,
  playback,
  onToggleTrack,
}: PopularTracksSectionProps) {
  const changeSave = useSaveItem();

  if (tracks.length === 0) {
    return <StatusMessage title="No popular tracks yet" />;
  }

  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        Popular
      </Text>

      {tracks.map((track) => (
        <PopularTrackRow
          key={track.id}
          track={track}
          isNowPlaying={playback.isPlaying && playback.activeTrackId === track.id}
          onTogglePlayback={() => onToggleTrack(track.id)}
          onToggleSave={() =>
            changeSave({ itemId: track.id, isSaved: !track.isSaved })
          }
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    ...typography.sectionTitle,
    marginTop: spacing.xl,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
