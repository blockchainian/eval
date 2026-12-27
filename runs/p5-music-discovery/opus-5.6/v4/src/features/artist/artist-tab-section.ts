import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

export type ArtistContentEntry =
  | { kind: 'track'; content: ArtistPopularTrack }
  | { kind: 'clip'; content: ArtistClip }
  | { kind: 'event'; content: ArtistEventItem }
  | { kind: 'merch'; content: ArtistMerchItem };

export interface ArtistTabSection {
  heading: string;
  entries: ArtistContentEntry[];
}

/** Maps an API tab label to its rows; an unknown label yields an empty section. */
export function buildArtistTabSection(
  artist: ArtistProfileResponse,
  tab: string,
): ArtistTabSection {
  switch (tab) {
    case 'Music':
      return {
        heading: 'Popular',
        entries: artist.popularTracks.map((content) => ({ kind: 'track', content })),
      };
    case 'Clips':
      return {
        heading: tab,
        entries: artist.clips.map((content) => ({ kind: 'clip', content })),
      };
    case 'Events':
      return {
        heading: tab,
        entries: artist.events.map((content) => ({ kind: 'event', content })),
      };
    case 'Merch':
      return {
        heading: tab,
        entries: artist.merch.map((content) => ({ kind: 'merch', content })),
      };
    default:
      return { heading: tab, entries: [] };
  }
}
