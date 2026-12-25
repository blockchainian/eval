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

export interface FeaturingPlaylistItem {
  id: string;
  title: string;
  subtitle: string;
  imageKey: AssetKey;
  artistSlug: string;
}

export interface SearchCatalogItem {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle: string;
  artistSlug: string;
  imageKey: AssetKey;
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
}

export interface ArtistClip {
  id: string;
  title: string;
  durationLabel: string;
  imageKey: AssetKey;
}

export interface ArtistEvent {
  id: string;
  monthShort: string;
  dayOfMonth: string;
  title: string;
  subtitle: string;
  venue: string;
}

export interface ArtistMerchItem {
  id: string;
  title: string;
  priceDisplay: string;
  imageKey: AssetKey;
}

export interface ArtistRecord {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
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
  events: ArtistEvent[];
  merch: ArtistMerchItem[];
}

export interface PlaybackState {
  activeTrackId: string | null;
  isPlaying: boolean;
  shuffleEnabled: boolean;
}

export interface TelemetryEntry {
  method: string;
  path: string;
  query: string;
  timestamp: string;
}

export interface MockStoreState {
  viewer: ViewerProfile;
  discover: Omit<DiscoverPayload, 'viewer'>;
  searchFilters: SearchFilterOption[];
  artists: Record<string, ArtistRecord>;
  featuringByArtist: Record<string, { heading: string; items: FeaturingPlaylistItem[] }>;
  primarySearchResults: SearchCatalogItem[];
  extraSongs: SearchCatalogItem[];
  profiles: SearchCatalogItem[];
  savedItemIds: Set<string>;
  playback: PlaybackState;
  telemetry: TelemetryEntry[];
}

export function createInitialStoreState(): MockStoreState {
  return {
    viewer: {
      id: 'viewer_alex',
      displayName: 'Alex',
      initial: 'A',
      avatarBgColor: '#1AE68E',
    },
    discover: {
      searchPlaceholder: 'What do you want to listen to?',
      startBrowsing: [
        {
          id: 'cat_music',
          title: 'Music',
          backgroundColor: '#DC158F',
          imageKey: 'browse-music',
          query: 'laufey',
        },
        {
          id: 'cat_podcasts',
          title: 'Podcasts',
          backgroundColor: '#006553',
          imageKey: 'browse-podcasts',
          query: 'podcasts',
        },
        {
          id: 'cat_audiobooks',
          title: 'Audiobooks',
          backgroundColor: '#1E3468',
          imageKey: 'browse-audiobooks',
          query: 'audiobooks',
        },
        {
          id: 'cat_live_events',
          title: 'Live Events',
          backgroundColor: '#8700E9',
          imageKey: 'browse-live-events',
          query: 'laufey',
        },
      ],
      discoverSomethingNew: [
        {
          id: 'disc_music_for_you',
          title: 'Music for you',
          imageKey: 'discover-music-for-you',
          query: 'laufey',
        },
        {
          id: 'disc_avoidant',
          title: '#avoidant',
          imageKey: 'discover-avoidant',
          query: 'falling behind',
        },
        {
          id: 'disc_sad_girl',
          title: '#sad girl',
          imageKey: 'discover-sad-girl',
          query: 'lover girl',
        },
      ],
      browseAll: [
        {
          id: 'browse_2025_music',
          title: '2025 in Music',
          backgroundColor: '#8F7204',
          imageKey: 'browse-2025-music',
          query: 'laufey',
        },
        {
          id: 'browse_2025_podcasts',
          title: '2025 in Podcasts',
          backgroundColor: '#61800A',
          imageKey: 'browse-2025-podcasts',
          query: 'podcasts',
        },
      ],
    },
    searchFilters: [
      { key: 'songs', label: 'Songs' },
      { key: 'artists', label: 'Artists' },
      { key: 'albums', label: 'Albums' },
      { key: 'playlists', label: 'Playlists' },
      { key: 'profiles', label: 'Profiles' },
    ],
    artists: {
      laufey: {
        id: 'artist_laufey',
        slug: 'laufey',
        name: 'Laufey',
        subtitle: 'Artist',
        verified: true,
        monthlyListenersCount: 36200000,
        monthlyListenersLabel: '36.2M monthly listeners',
        heroImageKey: 'artist-laufey-hero',
        avatarImageKey: 'artist-laufey-avatar',
        clipPreviewImageKey: 'artist-laufey-clip-thumb',
        isFollowing: false,
        tabs: ['Music', 'Clips', 'Events', 'Merch'],
        popularTracks: [
          {
            rank: 1,
            id: 'track_from_the_start',
            title: 'From The Start',
            playCount: 937554546,
            playCountDisplay: '937,554,546',
            hasVideo: false,
            imageKey: 'cover-from-the-start',
          },
          {
            rank: 2,
            id: 'track_winter_wonderland',
            title: 'Winter Wonderland',
            playCount: 172661391,
            playCountDisplay: '172,661,391',
            hasVideo: false,
            imageKey: 'cover-winter-wonderland',
          },
          {
            rank: 3,
            id: 'track_lover_girl',
            title: 'Lover Girl',
            playCount: 126318780,
            playCountDisplay: '126,318,780',
            hasVideo: true,
            imageKey: 'cover-lover-girl',
          },
          {
            rank: 4,
            id: 'track_falling_behind',
            title: 'Falling Behind',
            playCount: 454892464,
            playCountDisplay: '454,892,464',
            hasVideo: false,
            imageKey: 'cover-falling-behind',
          },
          {
            rank: 5,
            id: 'track_santa_baby',
            title: 'Santa Baby',
            playCount: 68819412,
            playCountDisplay: '68,819,412',
            hasVideo: false,
            imageKey: 'cover-santa-baby',
          },
        ],
        clips: [
          {
            id: 'clip_laufey_backstage',
            title: 'Behind the Scenes at Studio',
            durationLabel: '0:28',
            imageKey: 'artist-laufey-clip-thumb',
          },
          {
            id: 'clip_laufey_lover_girl_preview',
            title: 'Lover Girl Acoustic Preview',
            durationLabel: '0:34',
            imageKey: 'cover-lover-girl',
          },
        ],
        events: [
          {
            id: 'event_laufey_msg_dec12',
            monthShort: 'Dec',
            dayOfMonth: '12',
            title: 'Laufey',
            subtitle: 'Event • Madison Square Garden, New York',
            venue: 'Madison Square Garden, New York',
          },
          {
            id: 'event_laufey_royal_albert_dec18',
            monthShort: 'Dec',
            dayOfMonth: '18',
            title: 'Laufey',
            subtitle: 'Event • Royal Albert Hall, London',
            venue: 'Royal Albert Hall, London',
          },
        ],
        merch: [
          {
            id: 'merch_holiday_vinyl',
            title: 'A Very Laufey Holiday Vinyl',
            priceDisplay: '$34.00',
            imageKey: 'cover-holiday-album',
          },
          {
            id: 'merch_bewitched_tote',
            title: 'From The Start Canvas Tote',
            priceDisplay: '$28.00',
            imageKey: 'cover-from-the-start',
          },
        ],
      },
    },
    featuringByArtist: {
      laufey: {
        heading: 'Featuring Laufey',
        items: [
          {
            id: 'pl_this_is_laufey',
            title: 'This Is Laufey',
            subtitle: 'Playlist',
            imageKey: 'featuring-this-is-laufey',
            artistSlug: 'laufey',
          },
          {
            id: 'pl_laufey_radio',
            title: 'Laufey Radio',
            subtitle: 'Playlist',
            imageKey: 'featuring-laufey-radio',
            artistSlug: 'laufey',
          },
          {
            id: 'pl_pop_rising_2025',
            title: 'Pop Rising presents Best Pop Songs of 2025',
            subtitle: 'Playlist',
            imageKey: 'featuring-pop-rising-2025',
            artistSlug: 'laufey',
          },
        ],
      },
    },
    primarySearchResults: [
      {
        id: 'track_from_the_start',
        type: 'song',
        title: 'From The Start',
        subtitle: 'Song • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-from-the-start',
        hasOverflowMenu: true,
      },
      {
        id: 'album_very_laufey_holiday',
        type: 'album',
        title: 'A Very Laufey Holiday',
        subtitle: 'Album • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-holiday-album',
        hasOverflowMenu: false,
      },
      {
        id: 'track_lover_girl',
        type: 'song',
        title: 'Lover Girl',
        subtitle: 'Song • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-lover-girl',
        hasOverflowMenu: true,
      },
      {
        id: 'playlist_best_laufey_songs',
        type: 'playlist',
        title: 'Best Laufey songs',
        subtitle: 'Playlist',
        artistSlug: 'laufey',
        imageKey: 'cover-best-laufey-songs',
        hasOverflowMenu: false,
      },
      {
        id: 'track_santa_baby',
        type: 'song',
        title: 'Santa Baby',
        subtitle: 'Song • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-santa-baby',
        hasOverflowMenu: true,
      },
    ],
    extraSongs: [
      {
        id: 'track_winter_wonderland',
        type: 'song',
        title: 'Winter Wonderland',
        subtitle: 'Song • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-winter-wonderland',
        hasOverflowMenu: true,
      },
      {
        id: 'track_falling_behind',
        type: 'song',
        title: 'Falling Behind',
        subtitle: 'Song • Laufey',
        artistSlug: 'laufey',
        imageKey: 'cover-falling-behind',
        hasOverflowMenu: true,
      },
    ],
    profiles: [
      {
        id: 'profile_laufey_club',
        type: 'profile',
        title: 'Laufey Listeners Club',
        subtitle: 'Profile',
        artistSlug: 'laufey',
        imageKey: 'artist-laufey-avatar',
        hasOverflowMenu: false,
      },
    ],
    savedItemIds: new Set<string>(),
    playback: {
      activeTrackId: null,
      isPlaying: false,
      shuffleEnabled: false,
    },
    telemetry: [],
  };
}
