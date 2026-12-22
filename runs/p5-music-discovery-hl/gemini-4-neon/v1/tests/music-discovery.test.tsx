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
import { ArtistProfileScreen } from '@/screens/artist-profile-screen';
import { SearchDiscoverScreen } from '@/screens/search-discover-screen';
import { SearchResultsScreen } from '@/screens/search-results-screen';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';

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

async function renderWithProviders(element: ReactElement) {
  const queryClient = createTestQueryClient();
  const result = await render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </SafeAreaProvider>,
  );

  return {
    ...result,
    queryClient,
    async cleanup() {
      await result.unmount();
      queryClient.clear();
    },
  };
}

describe('Music Discovery integration', () => {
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
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
    const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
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

  describe('Initial render and live data binding', () => {
    it('renders live API-backed copy, categories, counts, and tracks across all three screens', async () => {
      const screen1 = await renderWithProviders(<SearchDiscoverScreen />);

      await waitFor(() => {
        expect(
          screen.getByText('What do you want to listen to?'),
        ).toBeTruthy();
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
      await screen1.cleanup();

      const screen2 = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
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
      expect(screen.getByText('Santa Baby')).toBeTruthy();
      expect(screen.getByText('Songs')).toBeTruthy();
      expect(screen.getByText('Artists')).toBeTruthy();
      expect(screen.getByText('Albums')).toBeTruthy();
      expect(screen.getByText('Playlists')).toBeTruthy();
      expect(screen.getByText('Profiles')).toBeTruthy();
      await screen2.cleanup();

      const screen3 = await renderWithProviders(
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
      expect(screen.getByText('172,661,391')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Video • 126,318,780')).toBeTruthy();
      expect(screen.getByText('Falling Behind')).toBeTruthy();
      expect(screen.getByText('454,892,464')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();
      expect(screen.getByText('68,819,412')).toBeTruthy();
      await screen3.cleanup();
    });
  });

  describe('Search, filter chips, and edge states', () => {
    it('updates results on live typing, toggles all filter chips, and resets to all', async () => {
      const mounted = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      const searchInput = screen.getByLabelText('Search catalog');
      await fireEvent.changeText(searchInput, 'falling behind');

      await waitFor(() => {
        expect(screen.getByText('Falling Behind')).toBeTruthy();
        expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();
      });

      await fireEvent.changeText(searchInput, 'laufey');

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
        expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      });

      await fireEvent.press(screen.getByText('Artists'));
      await waitFor(() => {
        expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
        expect(screen.queryByText('From The Start')).toBeNull();
      });

      await fireEvent.press(screen.getByText('Albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
        expect(screen.queryByText('From The Start')).toBeNull();
      });

      await fireEvent.press(screen.getByText('Playlists'));
      await waitFor(() => {
        expect(screen.getByText('Best Laufey songs')).toBeTruthy();
        expect(screen.getByText('This Is Laufey')).toBeTruthy();
        expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();
      });

      await fireEvent.press(screen.getByText('Profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
        expect(screen.queryByText('Best Laufey songs')).toBeNull();
      });

      await fireEvent.press(screen.getByText('Profiles'));
      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
        expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
      });

      await mounted.cleanup();
    });

    it('renders empty prompt on clear, no-results for non-matching query, and error state when API is unreachable', async () => {
      const mounted = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByLabelText('Clear search'));

      await waitFor(() => {
        expect(
          screen.getByText('Search for songs, artists, albums, or playlists'),
        ).toBeTruthy();
      });

      const searchInput = screen.getByLabelText('Search catalog');
      await fireEvent.changeText(searchInput, 'zzzznonexistent');

      await waitFor(() => {
        expect(
          screen.getByText('No results found for “zzzznonexistent”'),
        ).toBeTruthy();
      });

      await mounted.cleanup();

      const unreachablePort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${unreachablePort}`;

      try {
        const errorScreen = await renderWithProviders(
          <SearchResultsScreen initialQuery="laufey" />,
        );

        await waitFor(() => {
          expect(
            screen.getByText('Unable to load search results.'),
          ).toBeTruthy();
        });
        expect(screen.getByText('Retry')).toBeTruthy();

        await errorScreen.cleanup();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
      }
    });
  });

  describe('Cross-screen follow and save persistence', () => {
    it('persists follow state bidirectionally between SearchResultsScreen and ArtistProfileScreen', async () => {
      const resultsScreen = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
      });

      await fireEvent.press(screen.getByLabelText('Follow Laufey'));

      await waitFor(() => {
        expect(screen.getByLabelText('Unfollow Laufey')).toBeTruthy();
        expect(screen.getByText('Following')).toBeTruthy();
      });
      await resultsScreen.cleanup();

      const artistScreen = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByLabelText('Unfollow Laufey')).toBeTruthy();
        expect(screen.getByText('Following')).toBeTruthy();
      });

      await fireEvent.press(screen.getByLabelText('Unfollow Laufey'));

      await waitFor(() => {
        expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
        expect(screen.getByText('Follow')).toBeTruthy();
      });
      await artistScreen.cleanup();

      const resultsScreenAgain = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
        expect(screen.getByText('Follow')).toBeTruthy();
      });
      await resultsScreenAgain.cleanup();
    });

    it('persists saved song and event state from SearchResultsScreen to ArtistProfileScreen', async () => {
      const resultsScreen = await renderWithProviders(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(
          screen.getByLabelText('Save From The Start to library'),
        ).toBeTruthy();
        expect(screen.getByLabelText('Save Laufey to library')).toBeTruthy();
      });

      await fireEvent.press(
        screen.getByLabelText('Save From The Start to library'),
      );
      await fireEvent.press(screen.getByLabelText('Save Laufey to library'));

      await waitFor(() => {
        expect(
          screen.getByLabelText('Remove From The Start from library'),
        ).toBeTruthy();
        expect(
          screen.getByLabelText('Remove Laufey from library'),
        ).toBeTruthy();
      });
      await resultsScreen.cleanup();

      const artistResponse = await fetch(`${baseUrl}/api/artists/laufey`);
      const artistPayload =
        (await artistResponse.json()) as ArtistProfileResponse;
      const savedTrack = artistPayload.popularTracks.find(
        (track) => track.id === 'track_from_the_start',
      );
      expect(savedTrack?.isSaved).toBe(true);

      const artistScreen = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Events')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Events'));

      await waitFor(() => {
        expect(screen.getByText('Upcoming Events')).toBeTruthy();
        expect(
          screen.getByLabelText('Remove Laufey from library'),
        ).toBeTruthy();
        expect(screen.getByLabelText('Save Laufey to library')).toBeTruthy();
      });
      await artistScreen.cleanup();
    });
  });

  describe('Artist profile tabs and playback controls', () => {
    it('switches Music, Clips, Events, and Merch tabs with live API-backed items', async () => {
      const mounted = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
      });
      expect(screen.getByText('From The Start')).toBeTruthy();

      await fireEvent.press(screen.getByText('Clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
        expect(screen.getByText('0:28')).toBeTruthy();
        expect(screen.getByText('Lover Girl Acoustic Preview')).toBeTruthy();
        expect(screen.getByText('0:34')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Events'));
      await waitFor(() => {
        expect(screen.getByText('Upcoming Events')).toBeTruthy();
        expect(
          screen.getByText('Madison Square Garden, New York'),
        ).toBeTruthy();
        expect(screen.getByText('Royal Albert Hall, London')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        expect(screen.getByText('$34.00')).toBeTruthy();
        expect(screen.getByText('From The Start Canvas Tote')).toBeTruthy();
        expect(screen.getByText('$28.00')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Music'));
      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
        expect(screen.getByText('Lover Girl')).toBeTruthy();
      });

      await mounted.cleanup();
    });

    it('toggles shuffle, plays track 1, switches active track, and pauses against the mock API', async () => {
      const mounted = await renderWithProviders(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByLabelText('Toggle shuffle')).toBeTruthy();
        expect(screen.getByLabelText('Play')).toBeTruthy();
      });

      await fireEvent.press(screen.getByLabelText('Toggle shuffle'));

      await waitFor(async () => {
        const res = await fetch(`${baseUrl}/api/playback/state`);
        const state = (await res.json()) as PlaybackState;
        expect(state.shuffleEnabled).toBe(true);
      });

      await fireEvent.press(screen.getByLabelText('Play'));

      await waitFor(() => {
        expect(screen.getByLabelText('Pause')).toBeTruthy();
      });

      const afterPlayRes = await fetch(`${baseUrl}/api/playback/state`);
      const afterPlayState = (await afterPlayRes.json()) as PlaybackState;
      expect(afterPlayState).toEqual({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
        shuffleEnabled: true,
      });

      await fireEvent.press(
        screen.getByLabelText('Lover Girl, 126,318,780 plays'),
      );

      await waitFor(async () => {
        const res = await fetch(`${baseUrl}/api/playback/state`);
        const state = (await res.json()) as PlaybackState;
        expect(state).toEqual({
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
          shuffleEnabled: true,
        });
      });

      await fireEvent.press(screen.getByLabelText('Pause'));

      await waitFor(() => {
        expect(screen.getByLabelText('Play')).toBeTruthy();
      });

      const afterPauseRes = await fetch(`${baseUrl}/api/playback/state`);
      const afterPauseState = (await afterPauseRes.json()) as PlaybackState;
      expect(afterPauseState).toEqual({
        activeTrackId: 'track_lover_girl',
        isPlaying: false,
        shuffleEnabled: true,
      });

      await mounted.cleanup();
    });
  });
});
