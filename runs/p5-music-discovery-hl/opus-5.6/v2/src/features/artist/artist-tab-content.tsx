import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { EventRow } from '@/components/music/event-row';
import { SectionHeading } from '@/components/ui/section-heading';
import { ClipRow } from '@/features/artist/clip-row';
import { MerchRow } from '@/features/artist/merch-row';
import { PopularTrackRow } from '@/features/artist/popular-track-row';
import { layout, spacing } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistTabContentProps {
  artist: ArtistProfileResponse;
  activeTab: string;
  onToggleTrack: (trackId: string) => void;
}

export function ArtistTabContent({ artist, activeTab, onToggleTrack }: ArtistTabContentProps) {
  switch (activeTab) {
    case 'Music':
      return (
        <ArtistSection title="Popular">
          {artist.popularTracks.map((track) => (
            <PopularTrackRow
              key={track.id}
              track={track}
              isActive={track.id === artist.playback.activeTrackId}
              onPress={() => onToggleTrack(track.id)}
            />
          ))}
        </ArtistSection>
      );

    case 'Clips':
      return (
        <ArtistSection title="Clips">
          {artist.clips.map((clip) => (
            <ClipRow key={clip.id} clip={clip} />
          ))}
        </ArtistSection>
      );

    case 'Events':
      return (
        <ArtistSection title="Events">
          {artist.events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ArtistSection>
      );

    case 'Merch':
      return (
        <ArtistSection title="Merch">
          {artist.merch.map((merchItem) => (
            <MerchRow key={merchItem.id} merchItem={merchItem} />
          ))}
        </ArtistSection>
      );

    default:
      return null;
  }
}

interface ArtistSectionProps {
  title: string;
  children: ReactNode;
}

function ArtistSection({ title, children }: ArtistSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <SectionHeading title={title} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
    paddingTop: 17,
  },
  heading: {
    paddingHorizontal: layout.screenPadding,
  },
});
