import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
} from '@/types/music';

export type ArtistTabRow =
  | { kind: 'popular-heading'; key: string }
  | { kind: 'track'; key: string; track: ArtistPopularTrack }
  | { kind: 'clip'; key: string; clip: ArtistClip }
  | { kind: 'event'; key: string; event: ArtistEventItem }
  | { kind: 'merch'; key: string; merchItem: ArtistMerchItem };

/** Lists the rows shown under a content tab, keyed by its API label. */
export function buildArtistTabRows(
  artist: ArtistProfileResponse,
  activeTab: string | undefined,
): ArtistTabRow[] {
  switch (activeTab) {
    case 'Music':
      return [
        { kind: 'popular-heading', key: 'popular-heading' },
        ...artist.popularTracks.map(
          (track): ArtistTabRow => ({ kind: 'track', key: track.id, track }),
        ),
      ];
    case 'Clips':
      return artist.clips.map((clip) => ({ kind: 'clip', key: clip.id, clip }));
    case 'Events':
      return artist.events.map((event) => ({
        kind: 'event',
        key: event.id,
        event,
      }));
    case 'Merch':
      return artist.merch.map((merchItem) => ({
        kind: 'merch',
        key: merchItem.id,
        merchItem,
      }));
    default:
      return [];
  }
}
