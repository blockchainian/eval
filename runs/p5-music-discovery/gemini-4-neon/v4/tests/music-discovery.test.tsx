import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ArtistProfileScreen } from '@/features/artist-profile/artist-profile-screen';
import { SearchHomeScreen } from '@/features/search-home/search-home-screen';
import { SearchResultsScreen } from '@/features/search-results/search-results-screen';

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
      // Wait for mock API process to accept connections.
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
  element: ReactElement,
  queryClient: QueryClient = createTestQueryClient(),
) {
  const rendered = await render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </SafeAreaProvider>,
  );

  return { rendered, queryClient };
}

describe('Music Discovery integration suite', () => {
  let apiProcess: ChildProcess | null = null;
  let apiBaseUrl = '';
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    const port = await findAvailablePort();
    apiBaseUrl = `http://127.0.0.1:${port}`;
    const serverScript = path.resolve(__dirname, '../mock-api/server.ts');

    apiProcess = spawn(process.execPath, [serverScript], {
      env: {
        ...process.env,
        MOCK_API_HOST: '127.0.0.1',
        MOCK_API_PORT: String(port),
      },
      stdio: 'ignore',
    });

    await waitForHealth(apiBaseUrl);
    process.env.EXPO_PUBLIC_API_URL = apiBaseUrl;
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = apiBaseUrl;
    const response = await fetch(`${apiBaseUrl}/api/reset`, {
      method: 'POST',
    });
    expect(response.ok).toBe(true);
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

  describe('Initial Render & Data Binding', () => {
    it('renders live discover content on Screen 1', async () => {
      const { queryClient } = await renderWithProviders(<SearchHomeScreen />);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

      expect(screen.getByText('Start browsing')).toBeTruthy();
      expect(screen.getByText('Music')).toBeTruthy();
      expect(screen.getByText('Podcasts')).toBeTruthy();
      expect(screen.getByText('Discover something new')).toBeTruthy();
      expect(screen.getByText('Music for you')).toBeTruthy();
      expect(screen.getByText('Browse all')).toBeTruthy();
      expect(screen.getByText('2025 in Music')).toBeTruthy();

      queryClient.clear();
    });

    it('renders live search results on Screen 2', async () => {
      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();

      queryClient.clear();
    });

    it('renders live artist profile data on Screen 3', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      });

      expect(screen.getByText('Laufey')).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Winter Wonderland')).toBeTruthy();

      queryClient.clear();
    });
  });

  describe('Search, Filters & Edge States', () => {
    it('supports live query updates, filter chips, and resetting back to all', async () => {
      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      // Filter by Songs
      fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      });

      // Filter by Artists
      fireEvent.press(screen.getByTestId('filter-chip-artists'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row-laufey')).toBeTruthy();
        expect(screen.queryByText('Winter Wonderland')).toBeNull();
      });

      // Filter by Albums
      fireEvent.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
        expect(screen.queryByTestId('top-artist-row-laufey')).toBeNull();
      });

      // Filter by Playlists
      fireEvent.press(screen.getByTestId('filter-chip-playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      });

      // Filter by Profiles
      fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });

      // Tap active chip again to reset to all
      fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('renders no-results state for an unmatched query and clears query via clear button', async () => {
      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      const searchInput = screen.getByTestId('search-results-input');
      fireEvent.changeText(searchInput, 'zzzz-no-match');

      await waitFor(() => {
        expect(
          screen.getByText(/No results found for .*zzzz-no-match/i),
        ).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('search-results-clear-button'));
      await waitFor(() => {
        expect(searchInput.props.value).toBe('');
      });

      queryClient.clear();
    });

    it('renders an error state when the mock API is unreachable', async () => {
      const deadPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${deadPort}`;

      const { queryClient } = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Unable to load search results.')).toBeTruthy();
      });

      queryClient.clear();
    });
  });

  describe('Cross-Screen Persistence', () => {
    it('persists Follow and Save mutations across Screen 2 and Screen 3', async () => {
      const sharedQueryClient = createTestQueryClient();

      // Mutate Follow and Save on Screen 2
      const searchView = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
        sharedQueryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('search-follow-button-laufey')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('search-follow-button-laufey'));
      await waitFor(() => {
        expect(
          screen.getByTestId('search-follow-button-laufey').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      fireEvent.press(screen.getByTestId('save-toggle-event_laufey_msg_dec12'));
      await waitFor(() => {
        expect(
          screen.getByTestId('save-toggle-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      await searchView.rendered.unmount();

      // Verify persisted Follow & Event Save state on Screen 3 using a fresh QueryClient
      const freshQueryClient = createTestQueryClient();
      await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
        freshQueryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-follow-button')).toBeTruthy();
      });

      expect(
        screen.getByTestId('artist-follow-button').props.accessibilityState
          .selected,
      ).toBe(true);
      expect(screen.getByText('Following')).toBeTruthy();

      fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12'),
        ).toBeTruthy();
      });

      expect(
        screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
          .accessibilityState.selected,
      ).toBe(true);

      sharedQueryClient.clear();
      freshQueryClient.clear();
    });
  });

  describe('Artist Tabs & Playback Controls', () => {
    it('switches Music, Clips, Events, and Merch tabs with live API data', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('From The Start')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByText('Event • Madison Square Garden, New York'),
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

    it('updates Shuffle, Play/Pause, and active track selection against the mock API', async () => {
      const { queryClient } = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-play-button')).toBeTruthy();
      });

      // Toggle Shuffle on
      fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            .selected,
        ).toBe(true);
      });

      // Press Play (starts track 1 when none is active)
      fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            .selected,
        ).toBe(true);
        expect(
          screen.getByTestId('artist-track-row-track_from_the_start').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      // Select track 3
      fireEvent.press(screen.getByTestId('artist-track-row-track_lover_girl'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-track-row-track_lover_girl').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      // Verify server persisted playback state
      const playbackResponse = await fetch(`${apiBaseUrl}/api/playback/state`);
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

      queryClient.clear();
    });
  });
});
