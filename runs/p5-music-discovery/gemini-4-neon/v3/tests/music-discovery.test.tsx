import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ArtistProfileScreen } from '@/features/artist-profile/artist-profile-screen';
import { SearchHomeScreen } from '@/features/search-home/search-home-screen';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';
import type { PlaybackState } from '@/types/music';

const mockRouterPush = jest.fn();
const mockRouterBack = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterCanGoBack = jest.fn(() => true);
let mockRouteParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockRouteParams,
  useRouter: () => ({
    push: mockRouterPush,
    back: mockRouterBack,
    replace: mockRouterReplace,
    canGoBack: mockRouterCanGoBack,
  }),
  router: {
    push: (...args: unknown[]) => mockRouterPush(...args),
    back: (...args: unknown[]) => mockRouterBack(...args),
    replace: (...args: unknown[]) => mockRouterReplace(...args),
    canGoBack: () => mockRouterCanGoBack(),
  },
}));

const INITIAL_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probeServer = net.createServer();
    probeServer.unref();
    probeServer.on('error', reject);
    probeServer.listen(0, '127.0.0.1', () => {
      const address = probeServer.address();
      if (!address || typeof address === 'string') {
        probeServer.close();
        reject(new Error('Failed to allocate ephemeral port.'));
        return;
      }

      const { port } = address;
      probeServer.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }
        resolve(port);
      });
    });
  });
}

async function waitForMockApiHealth(
  baseUrl: string,
  timeoutMs = 5000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error(`Mock API server did not become healthy at ${baseUrl}`);
}

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

async function renderMusicScreen(screenElement: ReactElement) {
  const queryClient = createTestQueryClient();
  const renderResult = await render(
    <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
      <QueryClientProvider client={queryClient}>
        {screenElement}
      </QueryClientProvider>
    </SafeAreaProvider>,
  );

  return {
    queryClient,
    unmountScreen: async () => {
      await renderResult.unmount();
      queryClient.clear();
    },
  };
}

async function fetchLivePlaybackState(baseUrl: string): Promise<PlaybackState> {
  const response = await fetch(`${baseUrl}/api/playback/state`);
  return (await response.json()) as PlaybackState;
}

describe('Music Discovery integration flows', () => {
  let mockApiProcess: ChildProcess | null = null;
  let mockApiBaseUrl = '';
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  const activeCleanups: (() => Promise<void>)[] = [];

  async function mountScreen(screenElement: ReactElement) {
    const rendered = await renderMusicScreen(screenElement);
    activeCleanups.push(rendered.unmountScreen);
    return rendered;
  }

  beforeAll(async () => {
    const port = await findAvailablePort();
    mockApiBaseUrl = `http://127.0.0.1:${port}`;
    const serverScriptPath = path.resolve(__dirname, '../mock-api/server.ts');

    mockApiProcess = spawn(process.execPath, [serverScriptPath], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForMockApiHealth(mockApiBaseUrl);
    process.env.EXPO_PUBLIC_API_URL = mockApiBaseUrl;
  });

  beforeEach(async () => {
    mockRouteParams = {};
    mockRouterPush.mockClear();
    mockRouterBack.mockClear();
    mockRouterReplace.mockClear();
    mockRouterCanGoBack.mockClear();

    const resetResponse = await fetch(`${mockApiBaseUrl}/api/reset`, {
      method: 'POST',
    });
    if (!resetResponse.ok) {
      throw new Error(`Failed to reset mock API: ${resetResponse.status}`);
    }
  });

  afterEach(async () => {
    while (activeCleanups.length > 0) {
      const cleanup = activeCleanups.pop();
      if (cleanup) {
        await cleanup();
      }
    }
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (mockApiProcess && mockApiProcess.exitCode === null) {
      const processToStop = mockApiProcess;
      await new Promise<void>((resolve) => {
        processToStop.once('exit', () => resolve());
        processToStop.kill('SIGTERM');
      });
    }
  });

  describe('Initial Render & Data Binding', () => {
    it('renders live discover sections on SearchHomeScreen', async () => {
      const { unmountScreen } = await renderMusicScreen(<SearchHomeScreen />);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

      expect(screen.getByText('Start browsing')).toBeTruthy();
      expect(screen.getByText('Music')).toBeTruthy();
      expect(screen.getByText('Discover something new')).toBeTruthy();
      expect(screen.getByText('#avoidant')).toBeTruthy();
      expect(screen.getByText('Browse all')).toBeTruthy();
      expect(screen.getByText('2025 in Music')).toBeTruthy();

      await unmountScreen();
    });

    it('renders live search results, featuring cards, and filter chips on SearchResultsScreen', async () => {
      mockRouteParams = { q: 'laufey' };
      const { unmountScreen } = await renderMusicScreen(
        <SearchResultsScreen />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-laufey')).toBeTruthy();
      });

      expect(screen.getAllByText('Laufey').length).toBeGreaterThan(0);
      expect(screen.getByText(/Madison Square Garden/)).toBeTruthy();
      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();

      expect(screen.getByText('Songs')).toBeTruthy();
      expect(screen.getByText('Artists')).toBeTruthy();
      expect(screen.getByText('Albums')).toBeTruthy();
      expect(screen.getByText('Playlists')).toBeTruthy();
      expect(screen.getByText('Profiles')).toBeTruthy();

      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();

      await unmountScreen();
    });

    it('renders live artist header, tabs, and popular tracks on ArtistProfileScreen', async () => {
      mockRouteParams = { slug: 'laufey' };
      const { unmountScreen } = await renderMusicScreen(
        <ArtistProfileScreen />,
      );

      await waitFor(() => {
        expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      });

      expect(screen.getByText('Laufey')).toBeTruthy();
      expect(screen.getByTestId('artist-tab-music')).toBeTruthy();
      expect(screen.getByTestId('artist-tab-clips')).toBeTruthy();
      expect(screen.getByTestId('artist-tab-events')).toBeTruthy();
      expect(screen.getByTestId('artist-tab-merch')).toBeTruthy();

      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();

      await unmountScreen();
    });
  });

  describe('Search, Filters & Edge States', () => {
    it('updates live search results when typing and clears back to empty state', async () => {
      mockRouteParams = {};
      const { unmountScreen } = await renderMusicScreen(
        <SearchResultsScreen />,
      );

      expect(screen.getByText('Play what you love')).toBeTruthy();

      const searchInput = screen.getByTestId('search-results-input');
      await fireEvent.changeText(searchInput, 'lover girl');

      await waitFor(() => {
        expect(screen.getByText('Lover Girl')).toBeTruthy();
      });

      const clearButton = screen.getByTestId('search-clear-button');
      await fireEvent.press(clearButton);

      await waitFor(() => {
        expect(screen.getByText('Play what you love')).toBeTruthy();
      });
      expect(screen.queryByText('Lover Girl')).toBeNull();

      await unmountScreen();
    });

    it('re-queries the mock API across filter chips and resets to all on active chip tap', async () => {
      mockRouteParams = { q: 'laufey' };
      const { unmountScreen } = await renderMusicScreen(
        <SearchResultsScreen />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-laufey')).toBeTruthy();
      });

      // Songs filter
      await fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      });
      expect(screen.queryByTestId('top-artist-laufey')).toBeNull();
      expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();

      // Artists filter
      await fireEvent.press(screen.getByTestId('filter-chip-artists'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-laufey')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      // Albums filter
      await fireEvent.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      // Playlists filter
      await fireEvent.press(screen.getByTestId('filter-chip-playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      });
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.queryByText('From The Start')).toBeNull();

      // Profiles filter
      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      // Tapping active chip resets back to all
      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-laufey')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      });

      await unmountScreen();
    });

    it('renders the no-results state cleanly for an unmatched query', async () => {
      mockRouteParams = { q: 'zzzznotfound' };
      const { unmountScreen } = await renderMusicScreen(
        <SearchResultsScreen />,
      );

      await waitFor(() => {
        expect(
          screen.getByText('No results found for "zzzznotfound"'),
        ).toBeTruthy();
      });

      await unmountScreen();
    });

    it('renders the error state cleanly when an artist slug returns 404', async () => {
      mockRouteParams = { slug: 'unknown-artist' };
      const { unmountScreen } = await renderMusicScreen(
        <ArtistProfileScreen />,
      );

      await waitFor(() => {
        expect(screen.getByText('Unable to load artist')).toBeTruthy();
      });
      expect(screen.getByTestId('artist-retry-button')).toBeTruthy();

      await unmountScreen();
    });
  });

  describe('Cross-Screen Persistence', () => {
    it('persists Follow toggled on SearchResultsScreen to ArtistProfileScreen with a fresh QueryClient', async () => {
      mockRouteParams = { q: 'laufey' };
      const searchRender = await renderMusicScreen(<SearchResultsScreen />);

      await waitFor(() => {
        expect(screen.getByTestId('search-follow-button')).toBeTruthy();
      });
      expect(screen.getByText('Follow')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('search-follow-button'));

      await waitFor(async () => {
        expect(screen.getByText('Following')).toBeTruthy();
        const artistResponse = await fetch(
          `${mockApiBaseUrl}/api/artists/laufey`,
        );
        const artistPayload = (await artistResponse.json()) as {
          isFollowing: boolean;
        };
        expect(artistPayload.isFollowing).toBe(true);
      });

      await searchRender.unmountScreen();

      mockRouteParams = { slug: 'laufey' };
      const artistRender = await renderMusicScreen(<ArtistProfileScreen />);

      await waitFor(() => {
        expect(screen.getByTestId('artist-follow-button')).toBeTruthy();
      });
      expect(screen.getByText('Following')).toBeTruthy();
      expect(
        screen.getByTestId('artist-follow-button').props.accessibilityState,
      ).toEqual({ selected: true });

      await artistRender.unmountScreen();
    });

    it('persists saved upcoming event from SearchResultsScreen to ArtistProfileScreen Events tab', async () => {
      mockRouteParams = { q: 'laufey' };
      const searchRender = await renderMusicScreen(<SearchResultsScreen />);

      await waitFor(() => {
        expect(
          screen.getByTestId('save-toggle-event_laufey_msg_dec12'),
        ).toBeTruthy();
      });
      expect(
        screen.getByTestId('save-toggle-event_laufey_msg_dec12').props
          .accessibilityState,
      ).toEqual({ selected: false });

      await fireEvent.press(
        screen.getByTestId('save-toggle-event_laufey_msg_dec12'),
      );

      await waitFor(async () => {
        expect(
          screen.getByTestId('save-toggle-event_laufey_msg_dec12').props
            .accessibilityState,
        ).toEqual({ selected: true });
        const artistResponse = await fetch(
          `${mockApiBaseUrl}/api/artists/laufey`,
        );
        const artistPayload = (await artistResponse.json()) as {
          events: { id: string; isSaved: boolean }[];
        };
        const msgEvent = artistPayload.events.find(
          (eventItem) => eventItem.id === 'event_laufey_msg_dec12',
        );
        expect(msgEvent?.isSaved).toBe(true);
      });

      await searchRender.unmountScreen();

      mockRouteParams = { slug: 'laufey' };
      const artistRender = await renderMusicScreen(<ArtistProfileScreen />);

      await waitFor(() => {
        expect(screen.getByTestId('artist-tab-events')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));

      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12'),
        ).toBeTruthy();
      });
      expect(
        screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
          .accessibilityState,
      ).toEqual({ selected: true });

      await artistRender.unmountScreen();
    });
  });

  describe('Artist Tabs & Playback Controls', () => {
    it('switches between Music, Clips, Events, and Merch tabs with live API content', async () => {
      mockRouteParams = { slug: 'laufey' };
      const { unmountScreen } = await renderMusicScreen(
        <ArtistProfileScreen />,
      );

      await waitFor(() => {
        expect(screen.getByText('From The Start')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(screen.getByText(/Royal Albert Hall, London/)).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
      });

      await unmountScreen();
    });

    it('updates live mock API playback state for shuffle, play/pause, and track selection', async () => {
      mockRouteParams = { slug: 'laufey' };
      const { queryClient } = await mountScreen(<ArtistProfileScreen />);

      await waitFor(() => {
        expect(screen.getByTestId('artist-shuffle-button')).toBeTruthy();
        expect(queryClient.isFetching()).toBe(0);
      });

      // Toggle shuffle on
      await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(async () => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState,
        ).toEqual({ selected: true });
        expect(queryClient.isFetching()).toBe(0);
        const playbackState = await fetchLivePlaybackState(mockApiBaseUrl);
        expect(playbackState).toEqual({
          activeTrackId: null,
          isPlaying: false,
          shuffleEnabled: true,
        });
      });

      // Press play when no track is active -> starts track 1
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(async () => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState,
        ).toEqual({ selected: true });
        expect(queryClient.isFetching()).toBe(0);
        const playbackState = await fetchLivePlaybackState(mockApiBaseUrl);
        expect(playbackState).toEqual({
          activeTrackId: 'track_from_the_start',
          isPlaying: true,
          shuffleEnabled: true,
        });
      });

      // Press play again -> pauses playback
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(async () => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState,
        ).toEqual({ selected: false });
        expect(queryClient.isFetching()).toBe(0);
        const playbackState = await fetchLivePlaybackState(mockApiBaseUrl);
        expect(playbackState).toEqual({
          activeTrackId: 'track_from_the_start',
          isPlaying: false,
          shuffleEnabled: true,
        });
      });

      // Tap a specific popular track -> selects and plays it
      await fireEvent.press(
        screen.getByTestId('popular-track-track_lover_girl'),
      );
      await waitFor(async () => {
        expect(
          screen.getByTestId('popular-track-track_lover_girl').props
            .accessibilityState,
        ).toEqual({ selected: true });
        expect(queryClient.isFetching()).toBe(0);
        const playbackState = await fetchLivePlaybackState(mockApiBaseUrl);
        expect(playbackState).toEqual({
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
          shuffleEnabled: true,
        });
      });
    });
  });
});
