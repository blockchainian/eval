import { StyleSheet, Text, View } from 'react-native';
import { EventRow } from '@/components/catalog/event-row';
import { ClipRow } from '@/features/artist-profile/components/clip-row';
import { MerchRow } from '@/features/artist-profile/components/merch-row';
import { PopularTrackRow } from '@/features/artist-profile/components/popular-track-row';
import { colors, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistTabContentProps {
  artist: ArtistProfileResponse;
  selectedTab: string;
  onToggleTrack: (trackId: string) => void;
}

export function ArtistTabContent({
  artist,
  selectedTab,
  onToggleTrack,
}: ArtistTabContentProps) {
  switch (selectedTab) {
    case 'Music':
      return (
        <View>
          <Text accessibilityRole="header" style={styles.popularHeading}>
            Popular
          </Text>
          {artist.popularTracks.map((track) => (
            <PopularTrackRow
              key={track.id}
              track={track}
              isPlaying={
                artist.playback.isPlaying &&
                artist.playback.activeTrackId === track.id
              }
              onToggleTrack={onToggleTrack}
            />
          ))}
        </View>
      );

    case 'Clips':
      return (
        <View style={styles.section}>
          {artist.clips.map((clip) => (
            <ClipRow key={clip.id} clip={clip} />
          ))}
        </View>
      );

    case 'Events':
      return (
        <View style={styles.section}>
          {artist.events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </View>
      );

    case 'Merch':
      return (
        <View style={styles.section}>
          {artist.merch.map((merch) => (
            <MerchRow key={merch.id} merch={merch} />
          ))}
        </View>
      );

    default:
      return null;
  }
}

const styles = StyleSheet.create({
  popularHeading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    color: colors.textPrimary,
  },
  section: {
    paddingTop: spacing.md,
  },
});
