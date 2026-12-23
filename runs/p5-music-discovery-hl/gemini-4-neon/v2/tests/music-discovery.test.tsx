import {
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { ArtistProfileScreen } from '@/features/artist/artist-profile-screen';
import { SearchDiscoverScreen } from '@/features/discover/search-discover-screen';
import { SearchResultsScreen } from '@/features/search/search-results-screen';
import { colors } from '@/theme';
import {
  createTestQueryClient,
  renderWithProviders,
  startLocalMockApi,
  type MockApiHandle,
} from './test-harness';

describe('Music Discovery integration flow', () => {
  let mockApi: MockApiHandle;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    mockApi = await startLocalMockApi();
    process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
    await mockApi.resetState();
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    await mockApi.stopServer();
  });

  describe('Initial Render & Data Binding', () => {
    it('renders live discover sections from the mock API on Screen 1', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(<SearchDiscoverScreen />, queryClient);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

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

      queryClient.clear();
    });

    it('renders top artist, upcoming event, featuring carousel, and results on Screen 2', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      expect(screen.getByText('Artist')).toBeTruthy();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.getByText('Laufey Radio')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Best Laufey songs')).toBeTruthy();

      queryClient.clear();
    });

    it('renders hero, monthly listeners, tabs, and popular tracks on Screen 3', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      });

      expect(screen.getByText('Laufey')).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Video •')).toBeTruthy();
      expect(screen.getByText('126,318,780')).toBeTruthy();
      expect(screen.getByText('Falling Behind')).toBeTruthy();

      queryClient.clear();
    });
  });

  describe('Search, Filters & Edge States', () => {
    it('filters results across all filter chips and resets to all on active chip tap', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      // Songs filter
      fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      });

      // Artists filter
      fireEvent.press(screen.getByTestId('filter-chip-artists'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
        expect(screen.queryByText('From The Start')).toBeNull();
      });

      // Albums filter
      fireEvent.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
        expect(screen.queryByTestId('top-artist-row-laufey')).toBeNull();
      });

      // Playlists filter
      fireEvent.press(screen.getByTestId('filter-chip-playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
        expect(screen.getByText('This Is Laufey')).toBeTruthy();
      });

      // Profiles filter
      fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });

      // Tap active chip again to reset to all
      fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('renders no-results state for unmatched queries and prompt state when cleared', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      const searchInput = screen.getByTestId('search-query-input');
      fireEvent.changeText(searchInput, 'zzzz-unknown-query');

      await waitFor(() => {
        expect(screen.getByTestId('search-empty-state')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('search-clear-button'));

      await waitFor(() => {
        expect(screen.getByTestId('search-prompt-state')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('renders an error state when the mock API is unreachable', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('search-error-state')).toBeTruthy();
      });

      queryClient.clear();
    });
  });

  describe('Cross-Screen Persistence', () => {
    it('persists Follow and Save mutations from Screen 2 to Screen 3', async () => {
      const searchQueryClient = createTestQueryClient();
      const searchView = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        searchQueryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('search-follow-button-laufey')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('search-follow-button-laufey'));
      await waitFor(() => {
        expect(screen.getByText('Following')).toBeTruthy();
      });

      fireEvent.press(
        screen.getByTestId('save-button-event_laufey_msg_dec12'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('save-button-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      await searchView.unmount();
      searchQueryClient.clear();

      // Mount Screen 3 with a fresh QueryClient to verify real server persistence
      const artistQueryClient = createTestQueryClient();
      await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
        artistQueryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('Following')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      artistQueryClient.clear();
    });
  });

  describe('Artist Tabs & Playback Controls', () => {
    it('switches between Music, Clips, Events, and Merch tabs', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByText('Event • Royal Albert Hall, London'),
        ).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        expect(screen.getByText('$34.00')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-music'));
      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('toggles Play/Pause, Shuffle, and track selection against the mock API', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-play-button')).toBeTruthy();
      });

      // Play starts track 1 when none is active
      fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            .selected,
        ).toBe(true);
        const firstTrackTitle = screen.getByTestId(
          'popular-track-title-track_from_the_start',
        );
        expect(firstTrackTitle.props.style).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ color: colors.activeTrack }),
          ]),
        );
      });

      // Shuffle toggle
      fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            .selected,
        ).toBe(true);
      });

      // Select track 3
      fireEvent.press(
        screen.getByTestId('popular-track-pressable-track_lover_girl'),
      );
      await waitFor(() => {
        const thirdTrackTitle = screen.getByTestId(
          'popular-track-title-track_lover_girl',
        );
        expect(thirdTrackTitle.props.style).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ color: colors.activeTrack }),
          ]),
        );
      });

      // Pause via Play button
      fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            .selected,
        ).toBe(false);
      });

      queryClient.clear();
    });
  });
});
