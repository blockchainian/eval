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

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let mockSearchParams: Record<string, string | undefined> = {};

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>(
    'react-native',
  );

  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: (Component: unknown) => Component,
    },
    useSharedValue: (initialValue: unknown) => ({ value: initialValue }),
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    useReducedMotion: () => true,
    withTiming: (toValue: unknown) => toValue,
    withSpring: (toValue: unknown) => toValue,
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    canGoBack: () => mockRouter.canGoBack(),
  },
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockSearchParams,
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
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

async function renderWithProviders(ui: ReactElement) {
  const queryClient = createTestQueryClient();
  const renderResult = await render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );

  return {
    ...renderResult,
    async cleanup() {
      await renderResult.unmount();
      queryClient.clear();
    },
  };
}

describe('Music Discovery integration tests', () => {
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
    mockSearchParams = {};
    jest.clearAllMocks();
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

  describe('Initial Render & Data Binding', () => {
    it('renders live discover content on Screen 1 (/search)', async () => {
      const rendered = await renderWithProviders(<SearchHomeScreen />);

      try {
        await waitFor(() => {
          expect(
            screen.getByText('What do you want to listen to?'),
          ).toBeTruthy();
        });

        expect(screen.getByTestId('viewer-avatar')).toBeTruthy();
        expect(screen.getByText('A')).toBeTruthy();
        expect(screen.getByText('Search')).toBeTruthy();
        expect(screen.getByText('Start browsing')).toBeTruthy();
        expect(screen.getByText('Music')).toBeTruthy();
        expect(screen.getByText('Podcasts')).toBeTruthy();
        expect(screen.getByText('Discover something new')).toBeTruthy();
        expect(screen.getByText('Music for you')).toBeTruthy();
        expect(screen.getByText('Browse all')).toBeTruthy();
        expect(screen.getByText('2025 in Music')).toBeTruthy();
      } finally {
        await rendered.cleanup();
      }
    });

    it('renders live search results on Screen 2 (/search/results?q=laufey)', async () => {
      mockSearchParams = { q: 'laufey' };
      const rendered = await renderWithProviders(<SearchResultsScreen />);

      try {
        await waitFor(() => {
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
        });

        expect(screen.getAllByText('Laufey').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Follow')).toBeTruthy();
        expect(screen.getByText('Dec')).toBeTruthy();
        expect(screen.getByText('12')).toBeTruthy();
        expect(
          screen.getByText('Event • Madison Square Garden, New York'),
        ).toBeTruthy();
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
        expect(screen.getByText('This Is Laufey')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
        expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
        expect(screen.getByText('Lover Girl')).toBeTruthy();
      } finally {
        await rendered.cleanup();
      }
    });

    it('renders live artist profile data on Screen 3 (/search/artist/laufey)', async () => {
      const rendered = await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
      );

      try {
        await waitFor(() => {
          expect(screen.getByText('36.2M monthly listeners')).toBeTruthy();
        });

        expect(screen.getByText('Laufey')).toBeTruthy();
        expect(screen.getByTestId('artist-tab-music')).toBeTruthy();
        expect(screen.getByTestId('artist-tab-clips')).toBeTruthy();
        expect(screen.getByTestId('artist-tab-events')).toBeTruthy();
        expect(screen.getByTestId('artist-tab-merch')).toBeTruthy();
        expect(screen.getByText('Popular')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
        expect(screen.getByText('937,554,546')).toBeTruthy();
        expect(screen.getByText('Lover Girl')).toBeTruthy();
        expect(screen.getByText('Video • 126,318,780')).toBeTruthy();
      } finally {
        await rendered.cleanup();
      }
    });
  });

  describe('Search, Filters & Edge States', () => {
    it('updates live search results on text input and clears to the empty prompt', async () => {
      const rendered = await renderWithProviders(<SearchResultsScreen />);

      try {
        expect(screen.getByText('Find what you want to hear')).toBeTruthy();

        const searchInput = screen.getByTestId('search-input');
        await fireEvent.changeText(searchInput, 'lover girl');

        await waitFor(() => {
          expect(screen.getByText('Lover Girl')).toBeTruthy();
        });

        await fireEvent.press(screen.getByTestId('search-clear-button'));

        await waitFor(() => {
          expect(screen.getByText('Find what you want to hear')).toBeTruthy();
        });
      } finally {
        await rendered.cleanup();
      }
    });

    it('filters results by category chip and resets to all when tapping the active chip', async () => {
      mockSearchParams = { q: 'laufey' };
      const rendered = await renderWithProviders(<SearchResultsScreen />);

      try {
        await waitFor(() => {
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
        });

        // Songs filter
        await fireEvent.press(screen.getByTestId('filter-chip-songs'));
        await waitFor(() => {
          expect(screen.getByText('Winter Wonderland')).toBeTruthy();
          expect(screen.queryByTestId('top-artist-row')).toBeNull();
          expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();
        });

        // Artists filter
        await fireEvent.press(screen.getByTestId('filter-chip-artists'));
        await waitFor(() => {
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
          expect(screen.queryByText('From The Start')).toBeNull();
        });

        // Albums filter
        await fireEvent.press(screen.getByTestId('filter-chip-albums'));
        await waitFor(() => {
          expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
          expect(screen.queryByTestId('top-artist-row')).toBeNull();
          expect(screen.queryByText('From The Start')).toBeNull();
        });

        // Playlists filter
        await fireEvent.press(screen.getByTestId('filter-chip-playlists'));
        await waitFor(() => {
          expect(screen.getByText('Best Laufey songs')).toBeTruthy();
          expect(screen.getByText('This Is Laufey')).toBeTruthy();
          expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();
        });

        // Profiles filter
        await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
        await waitFor(() => {
          expect(screen.getByText('Laufey Listeners Club')).toBeTruthy();
          expect(screen.queryByText('Best Laufey songs')).toBeNull();
        });

        // Tapping active Profiles chip resets back to all
        await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
        await waitFor(() => {
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
          expect(screen.getByText('Featuring Laufey')).toBeTruthy();
          expect(screen.getByText('From The Start')).toBeTruthy();
        });
      } finally {
        await rendered.cleanup();
      }
    });

    it('renders the no-results state for a non-matching query', async () => {
      mockSearchParams = { q: 'zzzznotfound' };
      const rendered = await renderWithProviders(<SearchResultsScreen />);

      try {
        await waitFor(() => {
          expect(
            screen.getByText(/No results found for .*zzzznotfound/),
          ).toBeTruthy();
        });

        expect(
          screen.getByText('Check the spelling or try a different keyword.'),
        ).toBeTruthy();
      } finally {
        await rendered.cleanup();
      }
    });

    it('renders error states when an artist is not found or the API is unreachable', async () => {
      const unknownArtistRender = await renderWithProviders(
        <ArtistProfileScreen artistSlug="unknown-artist" />,
      );

      try {
        await waitFor(() => {
          expect(screen.getByText('Unable to load artist')).toBeTruthy();
        });

        expect(screen.getByTestId('artist-retry-button')).toBeTruthy();
      } finally {
        await unknownArtistRender.cleanup();
      }

      const closedPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${closedPort}`;
      const unreachableRender = await renderWithProviders(<SearchHomeScreen />);

      try {
        await waitFor(() => {
          expect(screen.getByText("Couldn't load Search")).toBeTruthy();
        });

        expect(screen.getByTestId('search-home-retry-button')).toBeTruthy();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
        await unreachableRender.cleanup();
      }
    });
  });

  describe('Cross-Screen Persistence', () => {
    it('persists artist follow toggles between Screen 2 and Screen 3', async () => {
      mockSearchParams = { q: 'laufey' };
      const searchRender = await renderWithProviders(<SearchResultsScreen />);

      try {
        await waitFor(() => {
          expect(screen.getByTestId('top-artist-follow-button')).toBeTruthy();
        });

        await fireEvent.press(screen.getByTestId('top-artist-follow-button'));

        await waitFor(() => {
          expect(screen.getByText('Following')).toBeTruthy();
        });
      } finally {
        await searchRender.cleanup();
      }

      const artistRender = await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
      );

      try {
        await waitFor(() => {
          const artistFollowButton = screen.getByTestId('artist-follow-button');
          expect(artistFollowButton.props.accessibilityState?.selected).toBe(
            true,
          );
        });

        expect(screen.getByText('Following')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('artist-follow-button'));

        await waitFor(() => {
          const artistFollowButton = screen.getByTestId('artist-follow-button');
          expect(artistFollowButton.props.accessibilityState?.selected).toBe(
            false,
          );
        });
      } finally {
        await artistRender.cleanup();
      }

      const searchRevisitRender = await renderWithProviders(
        <SearchResultsScreen />,
      );

      try {
        await waitFor(() => {
          const followButton = screen.getByTestId('top-artist-follow-button');
          expect(followButton.props.accessibilityState?.selected).toBe(false);
        });

        expect(screen.getByText('Follow')).toBeTruthy();
      } finally {
        await searchRevisitRender.cleanup();
      }
    });

    it('persists saved event toggles from Screen 2 to Screen 3 Events tab', async () => {
      mockSearchParams = { q: 'laufey' };
      const searchRender = await renderWithProviders(<SearchResultsScreen />);

      try {
        await waitFor(() => {
          expect(
            screen.getByTestId('save-button-event_laufey_msg_dec12'),
          ).toBeTruthy();
        });

        const searchSaveButton = screen.getByTestId(
          'save-button-event_laufey_msg_dec12',
        );
        expect(searchSaveButton.props.accessibilityState?.selected).toBe(false);

        await fireEvent.press(searchSaveButton);

        await waitFor(() => {
          const updatedSaveButton = screen.getByTestId(
            'save-button-event_laufey_msg_dec12',
          );
          expect(updatedSaveButton.props.accessibilityState?.selected).toBe(
            true,
          );
        });
      } finally {
        await searchRender.cleanup();
      }

      const artistRender = await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
      );

      try {
        await waitFor(() => {
          expect(screen.getByTestId('artist-tab-events')).toBeTruthy();
        });

        await fireEvent.press(screen.getByTestId('artist-tab-events'));

        await waitFor(() => {
          const artistEventSaveButton = screen.getByTestId(
            'artist-event-save-event_laufey_msg_dec12',
          );
          expect(artistEventSaveButton.props.accessibilityState?.selected).toBe(
            true,
          );
        });
      } finally {
        await artistRender.cleanup();
      }
    });
  });

  describe('Artist Tabs & Playback Controls', () => {
    it('switches across Music, Clips, Events, and Merch tabs with live API content', async () => {
      const rendered = await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
      );

      try {
        await waitFor(() => {
          expect(screen.getByText('Popular')).toBeTruthy();
        });

        expect(screen.getByText('From The Start')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('artist-tab-clips'));
        await waitFor(() => {
          expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
        });
        expect(screen.getByText('Lover Girl Acoustic Preview')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('artist-tab-events'));
        await waitFor(() => {
          expect(
            screen.getByText('Event • Madison Square Garden, New York'),
          ).toBeTruthy();
        });
        expect(
          screen.getByText('Event • Royal Albert Hall, London'),
        ).toBeTruthy();

        await fireEvent.press(screen.getByTestId('artist-tab-merch'));
        await waitFor(() => {
          expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        });
        expect(screen.getByText('$34.00')).toBeTruthy();
      } finally {
        await rendered.cleanup();
      }
    });

    it('updates play, shuffle, and active track state against the mock API', async () => {
      const rendered = await renderWithProviders(
        <ArtistProfileScreen artistSlug="laufey" />,
      );

      try {
        await waitFor(() => {
          expect(screen.getByTestId('artist-play-button')).toBeTruthy();
        });

        // Start playback from the main Play button (defaults to track 1)
        await fireEvent.press(screen.getByTestId('artist-play-button'));
        await waitFor(() => {
          const playButton = screen.getByTestId('artist-play-button');
          expect(playButton.props.accessibilityLabel).toBe('Pause');
          expect(playButton.props.accessibilityState?.selected).toBe(true);
        });

        const firstTrackRow = screen.getByTestId(
          'popular-track-track_from_the_start',
        );
        expect(firstTrackRow.props.accessibilityState?.selected).toBe(true);

        // Toggle shuffle on
        await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
        await waitFor(() => {
          const shuffleButton = screen.getByTestId('artist-shuffle-button');
          expect(shuffleButton.props.accessibilityState?.selected).toBe(true);
        });

        // Select another popular track
        await fireEvent.press(
          screen.getByTestId('popular-track-track_lover_girl'),
        );
        await waitFor(() => {
          const loverGirlRow = screen.getByTestId(
            'popular-track-track_lover_girl',
          );
          expect(loverGirlRow.props.accessibilityState?.selected).toBe(true);
        });

        const playbackResponse = await fetch(`${baseUrl}/api/playback/state`);
        const playbackState = await playbackResponse.json();
        expect(playbackState).toEqual({
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
          shuffleEnabled: true,
        });

        // Pause playback
        await fireEvent.press(screen.getByTestId('artist-play-button'));
        await waitFor(() => {
          const playButton = screen.getByTestId('artist-play-button');
          expect(playButton.props.accessibilityLabel).toBe('Play');
          expect(playButton.props.accessibilityState?.selected).toBe(false);
        });

        const pausedResponse = await fetch(`${baseUrl}/api/playback/state`);
        const pausedState = await pausedResponse.json();
        expect(pausedState).toEqual({
          activeTrackId: 'track_lover_girl',
          isPlaying: false,
          shuffleEnabled: true,
        });
      } finally {
        await rendered.cleanup();
      }
    });
  });
});
