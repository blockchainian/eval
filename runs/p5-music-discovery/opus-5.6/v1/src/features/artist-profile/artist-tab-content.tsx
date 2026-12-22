import { StyleSheet, Text, View } from 'react-native';
import { EventRow } from '@/components/music/event-row';
import { MediaRow } from '@/components/music/media-row';
import { StatusMessage } from '@/components/ui/status-message';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistTabContentProps {
  artist: ArtistProfileResponse;
  activeTab: string | undefined;
  onToggleTrack: (trackId: string) => void;
  onToggleSaved: (item: { id: string; isSaved: boolean }) => void;
}

export function ArtistTabContent({
  artist,
  activeTab,
  onToggleTrack,
  onToggleSaved,
}: ArtistTabContentProps) {
  const { activeTrackId, isPlaying } = artist.playback;

  switch (activeTab) {
    case 'Music':
      return (
        <View>
          <Text accessibilityRole="header" style={styles.heading}>
            Popular
          </Text>
          {artist.popularTracks.map((track) => (
            <PopularTrackRow
              key={track.id}
              track={track}
              isPlaying={isPlaying && activeTrackId === track.id}
              onTogglePlay={() => onToggleTrack(track.id)}
              onToggleSaved={() => onToggleSaved(track)}
            />
          ))}
        </View>
      );

    case 'Clips':
      return artist.clips.length > 0 ? (
        <View>
          {artist.clips.map((clip) => (
            <MediaRow
              key={clip.id}
              imageKey={clip.imageKey}
              title={clip.title}
              subtitle={clip.durationLabel}
            />
          ))}
        </View>
      ) : (
        <StatusMessage heading="No clips yet" />
      );

    case 'Events':
      return artist.events.length > 0 ? (
        <View>
          {artist.events.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              onToggleSaved={() => onToggleSaved(event)}
            />
          ))}
        </View>
      ) : (
        <StatusMessage heading="No upcoming events" />
      );

    case 'Merch':
      return artist.merch.length > 0 ? (
        <View>
          {artist.merch.map((merchItem) => (
            <MediaRow
              key={merchItem.id}
              imageKey={merchItem.imageKey}
              title={merchItem.title}
              subtitle={merchItem.priceDisplay}
            />
          ))}
        </View>
      ) : (
        <StatusMessage heading="No merch yet" />
      );

    default:
      return <StatusMessage heading="Nothing here yet" />;
  }
}

const styles = StyleSheet.create({
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenGutter,
    paddingBottom: spacing.sm,
  },
});
