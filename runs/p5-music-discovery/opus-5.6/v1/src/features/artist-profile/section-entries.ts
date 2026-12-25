import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

export type ArtistSectionEntry =
  | { kind: 'track'; id: string; track: ArtistPopularTrack }
  | { kind: 'clip'; id: string; clip: ArtistClip }
  | { kind: 'event'; id: string; event: ArtistEventItem }
  | { kind: 'merch'; id: string; merch: ArtistMerchItem };

/** Returns the rows of a tab; a tab this app doesn't know has none. */
export function buildSectionEntries(
  artist: ArtistProfileResponse,
  tabLabel: string,
): ArtistSectionEntry[] {
  switch (tabLabel.toLowerCase()) {
    case 'music':
      return artist.popularTracks.map((track) => ({ kind: 'track', id: track.id, track }));
    case 'clips':
      return artist.clips.map((clip) => ({ kind: 'clip', id: clip.id, clip }));
    case 'events':
      return artist.events.map((event) => ({ kind: 'event', id: event.id, event }));
    case 'merch':
      return artist.merch.map((merch) => ({ kind: 'merch', id: merch.id, merch }));
    default:
      return [];
  }
}
