import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import SearchHomeRoute from '@/app/(tabs)/search/index';
import SearchResultsRoute from '@/app/(tabs)/search/results';
import ArtistProfileRoute from '@/app/(tabs)/search/artist/[slug]';
import {
  createTestQueryClient,
  renderWithProviders,
  startMockApiServer,
  type MockApiHandle,
} from './test-harness';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockRouterPush = router.push as jest.Mock;
const mockRouterBack = router.back as jest.Mock;

describe('Music Discovery integration flow', () => {
  let api: MockApiHandle;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    api = await startMockApiServer();
    process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
  });

  beforeEach(async () => {
    await api.reset();
    process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
    mockUseLocalSearchParams.mockReturnValue({});
    mockRouterPush.mockClear();
    mockRouterBack.mockClear();
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    await api.stop();
  });

  describe('Screen 1 — Search Home', () => {
    it('renders live discover sections and navigates on search bar and tile taps', async () => {
      const { queryClient } = await renderWithProviders(<SearchHomeRoute />);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

      expect(screen.getByText('Search')).toBeTruthy();
      expect(screen.getByText('A')).toBeTruthy();
      expect(screen.getByText('Start browsing')).toBeTruthy();
      expect(screen.getByText('Music')).toBeTruthy();
      expect(screen.getByText('Podcasts')).toBeTruthy();
      expect(screen.getByText('Audiobooks')).toBeTruthy();
      expect(screen.getByText('Live Events')).toBeTruthy();
      expect(screen.getByText('Discover something new')).toBeTruthy();
      expect(screen.getByText('Music for you')).toBeTruthy();
      expect(screen.getByText('#avoidant')).toBeTruthy();
      expect(screen.getByText('#sad girl')).toBeTruthy();
      expect(screen.getByText('Browse all')).toBeTruthy();
      expect(screen.getByText('2025 in Music')).toBeTruthy();
      expect(screen.getByText('2025 in Podcasts')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('search-entry-bar'));
      expect(mockRouterPush).toHaveBeenCalledWith('/search/results');

      await fireEvent.press(screen.getByTestId('browse-tile-cat_music'));
      expect(mockRouterPush).toHaveBeenCalledWith({
        pathname: '/search/results',
        params: { q: 'laufey' },
      });

      await fireEvent.press(screen.getByTestId('discover-card-disc_sad_girl'));
      expect(mockRouterPush).toHaveBeenCalledWith({
        pathname: '/search/results',
        params: { q: 'lover girl' },
      });

      queryClient.clear();
    });
  });

  describe('Screen 2 — Search Results, Filters & Edge States', () => {
    it('renders top artist, upcoming event, featuring carousel, and mixed results for q=laufey', async () => {
      mockUseLocalSearchParams.mockReturnValue({ q: 'laufey' });

      const { queryClient } = await renderWithProviders(<SearchResultsRoute />);

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
      });

      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.getByText('Laufey Radio')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();
      expect(
        screen.getByTestId('upcoming-event-row-event_laufey_msg_dec12'),
      ).toBeTruthy();

      expect(
        screen.getByTestId('search-overflow-track_from_the_start'),
      ).toBeTruthy();
      expect(
        screen.queryByTestId('search-overflow-album_very_laufey_holiday'),
      ).toBeNull();

      await fireEvent.press(screen.getByTestId('top-artist-row-laufey'));
      expect(mockRouterPush).toHaveBeenCalledWith({
        pathname: '/search/artist/[slug]',
        params: { slug: 'laufey' },
      });

      queryClient.clear();
    });

    it('filters across Songs, Artists, Albums, Playlists, Profiles and resets to all', async () => {
      mockUseLocalSearchParams.mockReturnValue({ q: 'laufey' });

      const { queryClient } = await renderWithProviders(<SearchResultsRoute />);

      await waitFor(() => {
        expect(screen.getByTestId('filter-chip-songs')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      });
      expect(screen.queryByTestId('top-artist-row-laufey')).toBeNull();

      await fireEvent.press(screen.getByTestId('filter-chip-artists'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.press(screen.getByTestId('filter-chip-playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
        expect(screen.getByText('This Is Laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });

      // Tapping active filter chip resets back to all.
      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('handles live typing, clear button, no-results state, and Cancel navigation', async () => {
      const { queryClient } = await renderWithProviders(<SearchResultsRoute />);

      expect(screen.getByTestId('search-empty-prompt')).toBeTruthy();

      await fireEvent.changeText(
        screen.getByTestId('search-input'),
        'zzzznonexistent',
      );
      await waitFor(() => {
        expect(screen.getByTestId('search-no-results-state')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('clear-search-button'));
      await waitFor(() => {
        expect(screen.getByTestId('search-empty-prompt')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('cancel-search-button'));
      expect(mockRouterBack).toHaveBeenCalledTimes(1);

      queryClient.clear();
    });

    it('renders error state when the API request fails', async () => {
      mockUseLocalSearchParams.mockReturnValue({ slug: 'unknown-artist-404' });

      const { queryClient } = await renderWithProviders(<ArtistProfileRoute />);

      await waitFor(() => {
        expect(screen.getByTestId('artist-error-state')).toBeTruthy();
      });

      queryClient.clear();
    });
  });

  describe('Cross-Screen Persistence (Screen 2 ↔ Screen 3)', () => {
    it('syncs Follow and Saved event state across Search Results and Artist Profile', async () => {
      mockUseLocalSearchParams.mockReturnValue({ q: 'laufey' });
      const sharedQueryClient = createTestQueryClient();

      const searchRender = await renderWithProviders(
        <SearchResultsRoute />,
        sharedQueryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('search-follow-button-laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('search-follow-button-laufey'));
      await waitFor(() => {
        expect(
          screen.getByTestId('search-follow-button-laufey').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      await fireEvent.press(
        screen.getByTestId('search-save-event-event_laufey_msg_dec12'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('search-save-event-event_laufey_msg_dec12').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      await searchRender.unmount();

      // Render Screen 3 with a fresh QueryClient so state is verified directly from mock API.
      mockUseLocalSearchParams.mockReturnValue({ slug: 'laufey' });
      const freshQueryClient = createTestQueryClient();
      await renderWithProviders(<ArtistProfileRoute />, freshQueryClient);

      await waitFor(() => {
        expect(screen.getByTestId('artist-follow-button')).toBeTruthy();
      });

      expect(
        screen.getByTestId('artist-follow-button').props.accessibilityState
          ?.selected,
      ).toBe(true);

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      sharedQueryClient.clear();
      freshQueryClient.clear();
    });
  });

  describe('Screen 3 — Artist Profile Tabs & Playback Controls', () => {
    it('renders popular tracks, switches tabs, and updates playback and shuffle state', async () => {
      mockUseLocalSearchParams.mockReturnValue({ slug: 'laufey' });

      const { queryClient } = await renderWithProviders(<ArtistProfileRoute />);

      await waitFor(() => {
        expect(screen.getByTestId('artist-hero-name')).toBeTruthy();
      });

      expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Video • ')).toBeTruthy();

      // Toggle Shuffle.
      await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            ?.selected,
        ).toBe(true);
      });

      // Toggle Play button starts track 1 (From The Start).
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            ?.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('popular-track-row-track_from_the_start').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      // Selecting another track activates it.
      await fireEvent.press(
        screen.getByTestId('popular-track-row-track_lover_girl'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('popular-track-row-track_lover_girl').props
            .accessibilityState?.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('popular-track-row-track_from_the_start').props
            .accessibilityState?.selected,
        ).toBe(false);
      });

      // Switch tabs: Clips -> Events -> Merch -> Music.
      await fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(screen.getByText('Madison Square Garden, New York')).toBeTruthy();
        expect(screen.getByText('Royal Albert Hall, London')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        expect(screen.getByText('$34.00')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-music'));
      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
      });

      queryClient.clear();
    });
  });
});
