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
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ArtistProfileScreen } from '@/screens/artist-profile-screen';
import { SearchHomeScreen } from '@/screens/search-home-screen';
import { SearchResultsScreen } from '@/screens/search-results-screen';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

function findAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Failed to allocate ephemeral port.'));
        return;
      }

      const { port } = address;
      probe.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }
        resolve(port);
      });
    });
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        return;
      }
    } catch {
      // Wait for mock API server startup.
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

async function renderWithProviders(
  ui: ReactElement,
  queryClient: QueryClient = createTestQueryClient(),
) {
  const result = await render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );

  return {
    ...result,
    queryClient,
  };
}

describe('Music Discovery integration flow', () => {
  let apiProcess: ChildProcess | null = null;
  let baseUrl = '';
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    const port = await findAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const serverScript = path.resolve(__dirname, '../mock-api/server.ts');

    apiProcess = spawn(process.execPath, [serverScript], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(baseUrl);
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  });

  beforeEach(async () => {
    const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (apiProcess && apiProcess.exitCode === null) {
      const processToStop = apiProcess;
      await new Promise<void>((resolve) => {
        processToStop.once('exit', () => resolve());
        processToStop.kill('SIGTERM');
      });
    }
  });

  describe('Initial render and data binding', () => {
    it('renders Screen 1 live discover sections and wires navigation', async () => {
      const pushSpy = jest.spyOn(router, 'push').mockImplementation(() => {});
      const { queryClient } = await renderWithProviders(<SearchHomeScreen />);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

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
      expect(pushSpy).toHaveBeenCalledWith('/search/results');

      await fireEvent.press(screen.getByTestId('browse-tile-cat_music'));
      expect(pushSpy).toHaveBeenCalledWith({
        pathname: '/search/results',
        params: { q: 'laufey' },
      });

      queryClient.clear();
    });

    it('renders Screen 2 live search results for laufey', async () => {
      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
      expect(screen.getByText('Artist')).toBeTruthy();
      expect(screen.getByText('Dec')).toBeTruthy();
      expect(screen.getByText('12')).toBeTruthy();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();

      queryClient.clear();
    });

    it('renders Screen 3 live artist profile and popular tracks', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      });

      expect(screen.getByTestId('artist-hero-name')).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Video • ')).toBeTruthy();
      expect(screen.getByText('Falling Behind')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();

      queryClient.clear();
    });
  });

  describe('Search, filters, and edge states', () => {
    it('supports live query edits, filter chips, toggling back to all, and empty/no-results states', async () => {
      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('filter-chip-songs')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      });
      expect(screen.queryByText('Featuring Laufey')).toBeNull();

      await fireEvent.press(screen.getByTestId('filter-chip-artists'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
        expect(screen.queryByText('From The Start')).toBeNull();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
        expect(screen.queryByTestId('top-artist-row-laufey')).toBeNull();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });

      // Tapping active filter chip resets back to "all"
      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      // No-results state
      await fireEvent.changeText(
        screen.getByTestId('search-query-input'),
        'zzzz-no-such-artist',
      );
      await waitFor(() => {
        expect(screen.getByTestId('search-empty-state')).toBeTruthy();
      });

      // Clear query back to prompt state
      await fireEvent.press(screen.getByTestId('search-clear-button'));
      await waitFor(() => {
        expect(screen.getByText('Play what you love')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('renders an error state with retry for an unknown artist slug', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="nonexistent-artist" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Unable to load artist profile')).toBeTruthy();
      });
      expect(screen.getByTestId('artist-retry-button')).toBeTruthy();

      queryClient.clear();
    });
  });

  describe('Cross-screen persistence', () => {
    it('syncs Follow and Save mutations between Screen 2 and Screen 3 via mock API', async () => {
      const searchRender = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-follow-laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('top-artist-follow-laufey'));
      await waitFor(() => {
        expect(screen.getByText('Following')).toBeTruthy();
      });

      await fireEvent.press(
        screen.getByTestId('save-button-event_laufey_msg_dec12'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('save-button-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      await searchRender.unmount();
      searchRender.queryClient.clear();

      // Mount Screen 3 with a fresh QueryClient to prove persistence on the real mock API
      const artistRender = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Following')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      artistRender.queryClient.clear();
    });
  });

  describe('Artist tabs and playback controls', () => {
    it('switches Music/Clips/Events/Merch tabs and persists playback & shuffle state', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-play-button')).toBeTruthy();
      });

      // Toggle shuffle
      await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(screen.getByTestId('shuffle-active-dot')).toBeTruthy();
      });

      // Press Play -> starts track 1 ("From The Start")
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            .selected,
        ).toBe(true);
        expect(
          screen.getByTestId('popular-track-row-track_from_the_start').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      // Select track 3 ("Lover Girl") -> becomes active playing track
      await fireEvent.press(
        screen.getByTestId('popular-track-row-track_lover_girl'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('popular-track-row-track_lover_girl').props
            .accessibilityState.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('popular-track-row-track_from_the_start').props
            .accessibilityState.selected,
        ).toBe(false);
      });

      // Verify server state directly
      const playbackResponse = await fetch(`${baseUrl}/api/playback/state`);
      const playbackJson = (await playbackResponse.json()) as {
        activeTrackId: string | null;
        isPlaying: boolean;
        shuffleEnabled: boolean;
      };
      expect(playbackJson).toEqual({
        activeTrackId: 'track_lover_girl',
        isPlaying: true,
        shuffleEnabled: true,
      });

      // Switch secondary tabs
      await fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByText('Event • Royal Albert Hall, London'),
        ).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        expect(screen.getByText('$34.00')).toBeTruthy();
      });

      queryClient.clear();
    });
  });
});
