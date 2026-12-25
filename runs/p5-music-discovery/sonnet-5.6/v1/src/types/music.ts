export type AssetKey =
  | 'browse-music'
  | 'browse-podcasts'
  | 'browse-audiobooks'
  | 'browse-live-events'
  | 'discover-music-for-you'
  | 'discover-avoidant'
  | 'discover-sad-girl'
  | 'browse-2025-music'
  | 'browse-2025-podcasts'
  | 'artist-laufey-avatar'
  | 'featuring-this-is-laufey'
  | 'featuring-laufey-radio'
  | 'featuring-pop-rising-2025'
  | 'cover-from-the-start'
  | 'cover-holiday-album'
  | 'cover-lover-girl'
  | 'cover-best-laufey-songs'
  | 'cover-santa-baby'
  | 'cover-winter-wonderland'
  | 'cover-falling-behind'
  | 'artist-laufey-hero'
  | 'artist-laufey-clip-thumb';

export type SearchFilterKey =
  | 'all'
  | 'songs'
  | 'artists'
  | 'albums'
  | 'playlists'
  | 'profiles';

export type SearchResultType = 'song' | 'album' | 'playlist' | 'profile';

export interface ViewerProfile {
  id: string;
  displayName: string;
  initial: string;
  avatarBgColor: string;
}

export interface BrowseCategoryTile {
  id: string;
  title: string;
  backgroundColor: string;
  imageKey: AssetKey;
  query: string;
}

export interface DiscoverCard {
  id: string;
  title: string;
  imageKey: AssetKey;
  query: string;
}

export interface DiscoverPayload {
  viewer: ViewerProfile;
  searchPlaceholder: string;
  startBrowsing: BrowseCategoryTile[];
  discoverSomethingNew: DiscoverCard[];
  browseAll: BrowseCategoryTile[];
}

export interface SearchFilterOption {
  key: Exclude<SearchFilterKey, 'all'>;
  label: string;
}

export interface TopArtistSummary {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  verified: boolean;
  imageKey: AssetKey;
  isFollowing: boolean;
}

export interface FeaturingPlaylistItem {
  id: string;
  title: string;
  subtitle: string;
  imageKey: AssetKey;
  artistSlug: string;
}

export interface FeaturingSection {
  heading: string;
  items: FeaturingPlaylistItem[];
}

export interface SearchResultItem {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle: string;
  artistSlug: string;
  imageKey: AssetKey;
  isSaved: boolean;
  hasOverflowMenu: boolean;
}

export interface ArtistPopularTrack {
  rank: number;
  id: string;
  title: string;
  playCount: number;
  playCountDisplay: string;
  hasVideo: boolean;
  imageKey: AssetKey;
  isSaved: boolean;
}

export interface ArtistClip {
  id: string;
  title: string;
  durationLabel: string;
  imageKey: AssetKey;
}

export interface ArtistEventItem {
  id: string;
  monthShort: string;
  dayOfMonth: string;
  title: string;
  subtitle: string;
  venue: string;
  isSaved: boolean;
}

export interface ArtistMerchItem {
  id: string;
  title: string;
  priceDisplay: string;
  imageKey: AssetKey;
}

export interface PlaybackState {
  activeTrackId: string | null;
  isPlaying: boolean;
  shuffleEnabled: boolean;
}

export interface PlaybackUpdateInput {
  trackId?: string | null;
  isPlaying?: boolean;
  shuffleEnabled?: boolean;
}

export interface SearchResponse {
  query: string;
  activeFilter: SearchFilterKey;
  filters: SearchFilterOption[];
  topArtist: TopArtistSummary | null;
  upcomingEvent: ArtistEventItem | null;
  featuring: FeaturingSection | null;
  results: SearchResultItem[];
}

export interface ArtistProfileResponse {
  id: string;
  slug: string;
  name: string;
  verified: boolean;
  monthlyListenersCount: number;
  monthlyListenersLabel: string;
  heroImageKey: AssetKey;
  avatarImageKey: AssetKey;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  tabs: string[];
  popularTracks: ArtistPopularTrack[];
  clips: ArtistClip[];
  events: ArtistEventItem[];
  merch: ArtistMerchItem[];
  playback: PlaybackState;
}

export interface FollowResponse {
  artistId: string;
  slug: string;
  isFollowing: boolean;
}

export interface SavedItemResponse {
  itemId: string;
  isSaved: boolean;
}
