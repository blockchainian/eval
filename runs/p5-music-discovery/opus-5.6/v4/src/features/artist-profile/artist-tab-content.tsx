import { StatusMessage } from '@/components/ui/status-message';
import { ArtistClipsSection } from '@/features/artist-profile/artist-clips-section';
import { ArtistEventsSection } from '@/features/artist-profile/artist-events-section';
import { ArtistMerchSection } from '@/features/artist-profile/artist-merch-section';
import { PopularTracksSection } from '@/features/artist-profile/popular-tracks-section';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistTabContentProps {
  artist: ArtistProfileResponse;
  activeTab: string | undefined;
  onToggleTrack: (trackId: string) => void;
}

export function ArtistTabContent({
  artist,
  activeTab,
  onToggleTrack,
}: ArtistTabContentProps) {
  switch (activeTab) {
    case 'Music':
      return (
        <PopularTracksSection
          tracks={artist.popularTracks}
          playback={artist.playback}
          onToggleTrack={onToggleTrack}
        />
      );
    case 'Clips':
      return <ArtistClipsSection clips={artist.clips} />;
    case 'Events':
      return <ArtistEventsSection events={artist.events} />;
    case 'Merch':
      return <ArtistMerchSection merch={artist.merch} />;
    default:
      return <StatusMessage title="Nothing here yet" />;
  }
}
