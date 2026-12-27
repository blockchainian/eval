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
import { ArtistProfileScreen } from '@/features/artist/artist-profile-screen';
import { DiscoverScreen } from '@/features/discover/discover-screen';
import { SearchResultsScreen } from '@/features/search/search-results-screen';

const INITIAL_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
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

async function resetMockApiState(baseUrl: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  if (!response.ok) {
    throw new Error(`Failed to reset mock API state: ${response.status}`);
  }
}

describe('Music Discovery integration tests', () => {
  let apiProcess: ChildProcess | null = null;
  let mockApiBaseUrl = '';
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  const activeQueryClients: QueryClient[] = [];

  async function renderScreen(element: ReactElement) {
    const queryClient = new QueryClient({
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
    activeQueryClients.push(queryClient);

    return render(
      <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
        <QueryClientProvider client={queryClient}>
          {element}
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
  }

  beforeAll(async () => {
    const port = await findAvailablePort();
    mockApiBaseUrl = `http://127.0.0.1:${port}`;
    const serverScriptPath = path.resolve(__dirname, '../mock-api/server.ts');

    apiProcess = spawn(process.execPath, [serverScriptPath], {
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
    process.env.EXPO_PUBLIC_API_URL = mockApiBaseUrl;
    await resetMockApiState(mockApiBaseUrl);
  });

  afterEach(() => {
    for (const queryClient of activeQueryClients) {
      queryClient.clear();
    }
    activeQueryClients.length = 0;
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (apiProcess && apiProcess.exitCode === null) {
      const runningProcess = apiProcess;
      await new Promise<void>((resolve) => {
        runningProcess.once('exit', () => resolve());
        runningProcess.kill('SIGTERM');
      });
    }
  });

  describe('Initial Render & Data Binding', () => {
    it('renders live discover home sections and viewer profile on Screen 1', async () => {
      await renderScreen(<DiscoverScreen />);

      await waitFor(() => {
        expect(screen.getByText('What do you want to listen to?')).toBeTruthy();
      });

      expect(screen.getByText('A')).toBeTruthy();
      expect(screen.getByText('Music')).toBeTruthy();
      expect(screen.getByText('Podcasts')).toBeTruthy();
      expect(screen.getByText('Audiobooks')).toBeTruthy();
      expect(screen.getByText('Live Events')).toBeTruthy();

      expect(screen.getByText('Music for you')).toBeTruthy();
      expect(screen.getByText('#avoidant')).toBeTruthy();
      expect(screen.getByText('#sad girl')).toBeTruthy();

      expect(screen.getByText('2025 in Music')).toBeTruthy();
      expect(screen.getByText('2025 in Podcasts')).toBeTruthy();
    });

    it('renders top artist, upcoming event, featuring section, and catalog results on Screen 2', async () => {
      await renderScreen(<SearchResultsScreen initialQuery="laufey" />);

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row')).toBeTruthy();
      });

      expect(screen.getByTestId('upcoming-event-row')).toBeTruthy();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeTruthy();
      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();

      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Best Laufey songs')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();
    });

    it('renders artist header, tabs, and popular tracks with play counts on Screen 3', async () => {
      await renderScreen(<ArtistProfileScreen slug="laufey" />);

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
      expect(screen.getByText('Winter Wonderland')).toBeTruthy();
      expect(screen.getByText('Lover Girl')).toBeTruthy();
      expect(screen.getByText('Falling Behind')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();
    });
  });

  describe('Search, Filters & Edge States', () => {
    it('queries live search results, filters by each category chip, and resets to all on second tap', async () => {
      await renderScreen(<SearchResultsScreen initialQuery="" />);

      expect(screen.getByTestId('search-empty-prompt')).toBeTruthy();

      const searchInput = screen.getByTestId('search-input');
      await fireEvent.changeText(searchInput, 'laufey');

      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row')).toBeTruthy();
      });

      // Songs filter
      await fireEvent.press(screen.getByTestId('filter-chip-songs'));
      await waitFor(() => {
        expect(screen.getByText('Winter Wonderland')).toBeTruthy();
        expect(screen.queryByTestId('top-artist-row')).toBeNull();
      });
      expect(screen.queryByText('A Very Laufey Holiday')).toBeNull();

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

      // Tapping active filter resets back to all
      await fireEvent.press(screen.getByTestId('filter-chip-profiles'));
      await waitFor(() => {
        expect(screen.getByTestId('top-artist-row')).toBeTruthy();
        expect(screen.getByText('Featuring Laufey')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
      });
    });

    it('renders no-results state for unmatched queries and clears input via clear button', async () => {
      await renderScreen(<SearchResultsScreen initialQuery="zzzz-no-match" />);

      await waitFor(() => {
        expect(screen.getByTestId('search-no-results')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('search-clear-button'));

      await waitFor(() => {
        expect(screen.getByTestId('search-empty-prompt')).toBeTruthy();
      });
      expect(screen.getByTestId('search-input').props.value).toBe('');
    });

    it('renders error state with Retry when the API is unreachable and recovers when restored', async () => {
      const unreachablePort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${unreachablePort}`;

      try {
        await renderScreen(<SearchResultsScreen initialQuery="laufey" />);

        await waitFor(() => {
          expect(screen.getByTestId('search-error-state')).toBeTruthy();
        });
        expect(screen.getByTestId('search-retry-button')).toBeTruthy();

        process.env.EXPO_PUBLIC_API_URL = mockApiBaseUrl;
        await fireEvent.press(screen.getByTestId('search-retry-button'));

        await waitFor(() => {
          expect(screen.getByTestId('top-artist-row')).toBeTruthy();
        });
      } finally {
        process.env.EXPO_PUBLIC_API_URL = mockApiBaseUrl;
      }
    });
  });

  describe('Cross-Screen Persistence', () => {
    it('persists Follow state bidirectionally between Screen 2 and Screen 3', async () => {
      const searchRender = await renderScreen(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('search-follow-button')).toBeTruthy();
      });

      const searchFollowButton = screen.getByTestId('search-follow-button');
      expect(searchFollowButton.props.accessibilityState?.selected).toBe(false);

      await fireEvent.press(searchFollowButton);

      await waitFor(() => {
        expect(screen.getByText('Following')).toBeTruthy();
      });

      await searchRender.unmount();

      // Verify persisted Following state on Screen 3 with a fresh QueryClient
      const artistRender = await renderScreen(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-follow-button')).toBeTruthy();
      });

      const artistFollowButton = screen.getByTestId('artist-follow-button');
      expect(artistFollowButton.props.accessibilityState?.selected).toBe(true);
      expect(screen.getByText('Following')).toBeTruthy();

      // Unfollow from Screen 3 and confirm Screen 2 reflects Follow
      await fireEvent.press(artistFollowButton);

      await waitFor(() => {
        expect(screen.getByText('Follow')).toBeTruthy();
      });

      await artistRender.unmount();

      await renderScreen(<SearchResultsScreen initialQuery="laufey" />);

      await waitFor(() => {
        const refreshedFollowButton = screen.getByTestId(
          'search-follow-button',
        );
        expect(refreshedFollowButton.props.accessibilityState?.selected).toBe(
          false,
        );
      });
    });

    it('persists saved tracks and events from Screen 2 onto Screen 3', async () => {
      const searchRender = await renderScreen(
        <SearchResultsScreen initialQuery="laufey" />,
      );

      await waitFor(() => {
        expect(
          screen.getByTestId('save-button-track_from_the_start'),
        ).toBeTruthy();
        expect(
          screen.getByTestId('save-button-event_laufey_msg_dec12'),
        ).toBeTruthy();
      });

      await fireEvent.press(
        screen.getByTestId('save-button-track_from_the_start'),
      );
      await fireEvent.press(
        screen.getByTestId('save-button-event_laufey_msg_dec12'),
      );

      await waitFor(() => {
        expect(
          screen.getByTestId('save-button-track_from_the_start').props
            .accessibilityState?.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('save-button-event_laufey_msg_dec12').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      await searchRender.unmount();

      // Verify saved badge on Popular tracks and saved state in Events tab on Screen 3
      await renderScreen(<ArtistProfileScreen slug="laufey" />);

      await waitFor(() => {
        expect(
          screen.getByTestId('track-saved-badge-track_from_the_start'),
        ).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));

      await waitFor(() => {
        expect(
          screen.getByTestId('artist-event-save-event_laufey_msg_dec12').props
            .accessibilityState?.selected,
        ).toBe(true);
      });
    });
  });

  describe('Artist Tabs & Playback Controls', () => {
    it('switches Music, Clips, Events, and Merch tabs with live API content', async () => {
      await renderScreen(<ArtistProfileScreen slug="laufey" />);

      await waitFor(() => {
        expect(screen.getByText('Popular')).toBeTruthy();
        expect(screen.getByText('From The Start')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-clips'));
      await waitFor(() => {
        expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
        expect(screen.getByText('0:28')).toBeTruthy();
        expect(screen.getByText('Lover Girl Acoustic Preview')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      await waitFor(() => {
        expect(
          screen.getByText('Madison Square Garden, New York'),
        ).toBeTruthy();
        expect(screen.getByText('Royal Albert Hall, London')).toBeTruthy();
      });

      await fireEvent.press(screen.getByTestId('artist-tab-merch'));
      await waitFor(() => {
        expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();
        expect(screen.getByText('$34.00')).toBeTruthy();
        expect(screen.getByText('From The Start Canvas Tote')).toBeTruthy();
      });
    });

    it('persists Shuffle, Play/Pause, and popular track selection via playback API', async () => {
      const firstRender = await renderScreen(
        <ArtistProfileScreen slug="laufey" />,
      );

      await waitFor(() => {
        expect(screen.getByTestId('artist-play-button')).toBeTruthy();
      });

      expect(
        screen.getByTestId('artist-shuffle-button').props.accessibilityState
          ?.selected,
      ).toBe(false);
      expect(
        screen.getByTestId('artist-play-button').props.accessibilityLabel,
      ).toBe('Play');

      // Toggle Shuffle on
      await fireEvent.press(screen.getByTestId('artist-shuffle-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            ?.selected,
        ).toBe(true);
      });

      // Pressing Play with no active track starts track 1
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityLabel,
        ).toBe('Pause');
        expect(
          screen.getByTestId('popular-track-track_from_the_start').props
            .accessibilityState?.selected,
        ).toBe(true);
      });

      // Selecting another popular track switches active track
      await fireEvent.press(
        screen.getByTestId('popular-track-track_lover_girl'),
      );
      await waitFor(() => {
        expect(
          screen.getByTestId('popular-track-track_lover_girl').props
            .accessibilityState?.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('popular-track-track_from_the_start').props
            .accessibilityState?.selected,
        ).toBe(false);
      });

      // Pressing Pause stops playback while keeping active track
      await fireEvent.press(screen.getByTestId('artist-play-button'));
      await waitFor(() => {
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityLabel,
        ).toBe('Play');
      });

      await firstRender.unmount();

      // Re-render with a fresh QueryClient to confirm live API persistence
      await renderScreen(<ArtistProfileScreen slug="laufey" />);

      await waitFor(() => {
        expect(
          screen.getByTestId('artist-shuffle-button').props.accessibilityState
            ?.selected,
        ).toBe(true);
        expect(
          screen.getByTestId('artist-play-button').props.accessibilityLabel,
        ).toBe('Play');
        expect(
          screen.getByTestId('popular-track-track_lover_girl').props
            .accessibilityState?.selected,
        ).toBe(true);
      });
    });
  });
});
