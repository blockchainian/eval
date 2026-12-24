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
import SearchDiscoverScreen from '@/app/(tabs)/search/index';
import SearchResultsScreen from '@/app/(tabs)/search/results';
import ArtistProfileScreen from '@/app/(tabs)/search/artist/[slug]';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockRouteParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    back: (...args: unknown[]) => mockBack(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    canGoBack: () => true,
  },
  useRouter: () => ({
    push: (...args: unknown[]) => mockPush(...args),
    back: (...args: unknown[]) => mockBack(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockRouteParams,
}));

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

function renderWithProviders(ui: ReactElement, queryClient: QueryClient) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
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
    mockPush.mockReset();
    mockBack.mockReset();
    mockReplace.mockReset();
    mockRouteParams = {};
    process.env.EXPO_PUBLIC_API_URL = baseUrl;

    const resetResponse = await fetch(`${baseUrl}/api/reset`, {
      method: 'POST',
    });
    expect(resetResponse.ok).toBe(true);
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

  describe('Screen 1: Search Home', () => {
    it('renders live discover sections and navigates on search bar and tile taps', async () => {
      const queryClient = createTestQueryClient();
      await renderWithProviders(<SearchDiscoverScreen />, queryClient);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

      expect(screen.getByText('A')).toBeTruthy();
      expect(screen.getByText('Music')).toBeTruthy();
      expect(screen.getByText('Podcasts')).toBeTruthy();
      expect(screen.getByText('Music for you')).toBeTruthy();
      expect(screen.getByText('#avoidant')).toBeTruthy();
      expect(screen.getByText('2025 in Music')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('search-home-search-bar'));
      expect(mockPush).toHaveBeenCalledWith('/search/results');

      await fireEvent.press(screen.getByTestId('browse-tile-cat_music'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/search/results',
        params: { q: 'laufey' },
      });

      queryClient.clear();
    });
  });

  describe('Screen 2: Search Results, Filters & Edge States', () => {
    it('renders live search results, switches filter chips, and resets active chip to all', async () => {
      mockRouteParams = { q: 'laufey' };
      const queryClient = createTestQueryClient();
      await renderWithProviders(<SearchResultsScreen />, queryClient);

      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('search-filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      });
      expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();

      await fireEvent.press(screen.getByTestId('search-filter-chip-albums'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      });
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.press(screen.getByTestId('search-filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
      });

      // Tapping active filter resets back to 'all'.
      await fireEvent.press(screen.getByTestId('search-filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      });

      queryClient.clear();
    });

    it('handles clearing query, no-results state, and API error state', async () => {
      mockRouteParams = { q: 'laufey' };
      const queryClient = createTestQueryClient();
      await renderWithProviders(<SearchResultsScreen />, queryClient);

      await waitFor(() => {
        expect(screen.getByText('From The Start')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('search-results-clear-button'));
      await waitFor(() => {
        expect(screen.queryByText('From The Start')).toBeNull();
      });

      await fireEvent.changeText(
        screen.getByTestId('search-results-input'),
        'zzzznonexistent',
      );
      await waitFor(() => {
        expect(screen.getByText(/No results/i)).toBeTruthy();
      });

      // Point to an unreachable port to verify real error handling.
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      await fireEvent.changeText(
        screen.getByTestId('search-results-input'),
        'trigger-error',
      );
      await waitFor(() => {
        expect(screen.getByText(/Something went wrong/i)).toBeTruthy();
      });

      queryClient.clear();
    });
  });

  describe('Cross-Screen Persistence: Follow & Save', () => {
    it('persists Follow and Save mutations between Screen 2 and Screen 3', async () => {
      mockRouteParams = { q: 'laufey' };
      const queryClient = createTestQueryClient();
      const firstRender = await renderWithProviders(
        <SearchResultsScreen />,
        queryClient,
      );

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-follow-button')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('top-artist-follow-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('top-artist-follow-button').props.accessibilityState
            .selected,
        ).toBe(true);
      });

      await fireEvent.press(screen.getByTestId('upcoming-event-save-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('upcoming-event-save-button').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      await firstRender.unmount();
      queryClient.clear();

      // Mount Screen 3 with a fresh QueryClient to prove server-side persistence.
      mockRouteParams = { slug: 'laufey' };
      const secondQueryClient = createTestQueryClient();
      await renderWithProviders(<ArtistProfileScreen />, secondQueryClient);

      await waitFor(() => {
        expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
      });

      expect(
        screen.getByTestId('artist-follow-button').props.accessibilityState
          .selected,
      ).toBe(true);

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      secondQueryClient.clear();
    });
  });

  describe('Screen 3: Artist Profile Tabs & Playback Controls', () => {
    it('switches Music/Clips/Events/Merch tabs and persists playback controls', async () => {
      mockRouteParams = { slug: 'laufey' };
      const queryClient = createTestQueryClient();
      await renderWithProviders(<ArtistProfileScreen />, queryClient);

      await waitFor(() => {
        expect(screen.getByText('From The Start')).toBeTruthy();
      });

      expect(screen.getByText('937,554,546')).toBeTruthy();

      // Toggle Shuffle.
      await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            .selected,
        ).toBe(true);
      });

      // Press Play -> starts track 1.
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityState
            .selected,
        ).toBe(true);
      });
      expect(
        screen.getByTestId('artist-track-row-track_from_the_start').props
          .accessibilityState.selected,
      ).toBe(true);

      // Select track 3 -> becomes active track.
      await fireEvent.press(
        screen.getByTestId('artist-track-row-track_lover_girl'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-track-row-track_lover_girl').props
            .accessibilityState.selected,
        ).toBe(true);
      });

      // Verify server playback state directly.
      const playbackRes = await fetch(`${baseUrl}/api/playback/state`);
      const playbackJson = (await playbackRes.json()) as {
        activeTrackId: string | null;
        isPlaying: boolean;
        shuffleEnabled: boolean;
      };
      expect(playbackJson).toEqual({
        activeTrackId: 'track_lover_girl',
        isPlaying: true,
        shuffleEnabled: true,
      });

      // Switch tabs: Clips -> Events -> Merch -> Music.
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
      });

      await fireEvent.press(screen.getByTestId('artist-tab-music'));
      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
      });

      queryClient.clear();
    });
  });
});
