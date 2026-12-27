import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SearchDiscoverScreen from '@/app/(tabs)/search/index';
import SearchResultsScreen from '@/app/(tabs)/search/results';
import ArtistProfileScreen from '@/app/(tabs)/search/artist/[slug]';
import SearchStackLayout from '@/app/(tabs)/search/_layout';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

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

async function openSearch(initialUrl: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { gcTime: 0 },
    },
  });

  await renderRouter(
    {
      'search/_layout': SearchStackLayout,
      'search/index': SearchDiscoverScreen,
      'search/results': SearchResultsScreen,
      'search/artist/[slug]': ArtistProfileScreen,
    },
    {
      initialUrl,
      wrapper: ({ children }) => (
        <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        </SafeAreaProvider>
      ),
    },
  );
}

describe('Music discovery', () => {
  let apiProcess: ChildProcess | null = null;
  let baseUrl: string;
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
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
    const reset = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(reset.ok).toBe(true);
  });

  afterEach(() => {
    jest.useRealTimers();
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

  describe('Search', () => {
    it('opens a discovery card with its API query', async () => {
      await openSearch('/search');
      await screen.findByText('What do you want to listen to?');

      await fireEvent.press(screen.getByText('#avoidant'));
      await screen.findByDisplayValue('falling behind');
      await screen.findByText('Falling Behind');
    });

    it('searches as the user types and distinguishes no matches from a cleared query', async () => {
      await openSearch('/search/results');
      const input = await screen.findByLabelText('Search');

      await fireEvent.changeText(input, 'winter');
      await screen.findByText('Winter Wonderland');

      await fireEvent.changeText(input, 'unmatched title');
      await screen.findByText('No results');
      expect(screen.queryByText('Winter Wonderland')).toBeNull();

      await fireEvent.press(screen.getByLabelText('Clear search'));
      await screen.findByText('What do you want to listen to?');
      expect(input).toHaveDisplayValue('');
    });

    it('reports a server error separately from an empty response', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
      await openSearch('/search/results?q=laufey');

      await screen.findByText('Unable to load search results.');
      expect(screen.queryByText('No results')).toBeNull();
    });

    it('filters the catalog and restores all results on a second tap', async () => {
      await openSearch('/search/results?q=laufey');
      await screen.findByText('Follow');

      const filters = [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Follow'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ];

      for (const [label, result] of filters) {
        await fireEvent.press(screen.getByText(label));
        await screen.findByText(result);
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }

      await fireEvent.press(screen.getByText('Profiles'));
      await screen.findByText('Featuring Laufey');
      expect(screen.getByText('From The Start')).toBeOnTheScreen();

      const response = await fetch(`${baseUrl}/api/telemetry`);
      const { requests }: { requests: { path: string; query: string }[] } = await response.json();
      const requestedFilters = requests
        .filter(({ path }) => path === '/api/search')
        .map(({ query }) => new URLSearchParams(query).get('filter') ?? 'all');
      expect(requestedFilters).toEqual([
        'all', 'songs', 'artists', 'albums', 'playlists', 'profiles', 'all',
      ]);
    });
  });

  describe('Library changes', () => {
    it('shows a saved search event in the artist events tab', async () => {
      await openSearch('/search/results?q=laufey');
      const saveEvent = await screen.findByLabelText(/Save Laufey at Madison Square Garden/);
      await fireEvent.press(saveEvent);
      await screen.findByLabelText(/Remove Laufey at Madison Square Garden/);

      await fireEvent.press(screen.getByText('Artist'));
      const eventsTab = await screen.findByText('Events');
      await fireEvent.press(eventsTab);
      expect(screen.getByLabelText(/Remove Laufey at Madison Square Garden/)).toBeSelected();
      expect(screen.getByLabelText(/Save Laufey at Royal Albert Hall/)).not.toBeSelected();
    });

    it('keeps follow and track saves in sync through an artist round trip', async () => {
      await openSearch('/search/results?q=laufey');
      const followButton = await screen.findByText('Follow');
      await fireEvent.press(followButton);
      await screen.findByText('Following');

      await fireEvent.press(screen.getByLabelText('Save From The Start'));
      await screen.findByLabelText('Remove From The Start');
      const artist = await fetchArtistProfile('laufey');
      expect(artist.isFollowing).toBe(true);
      expect(artist.popularTracks[0].isSaved).toBe(true);

      await fireEvent.press(screen.getByText('Artist'));
      await screen.findByText('36.2M monthly listeners');
      await fireEvent.press(screen.getByText('Following'));
      await screen.findByText('Follow');

      await fireEvent.press(screen.getByLabelText('Remove From The Start'));
      await waitFor(() => {
        expect(screen.queryByLabelText('Remove From The Start')).toBeNull();
      });

      await fireEvent.press(screen.getByLabelText('Back'));
      await screen.findByLabelText('Save From The Start');
      expect(screen.getByText('Follow')).toBeOnTheScreen();
    });
  });

  describe('Artist profile', () => {
    it('starts the first track, shuffles and toggles another track', async () => {
      await openSearch('/search/artist/laufey');
      const playButton = await screen.findByLabelText('Play');
      await fireEvent.press(playButton);
      const pauseButton = await screen.findByLabelText('Pause');
      const initialPlayback = await fetchPlaybackState();
      expect(initialPlayback).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(pauseButton);
      await screen.findByLabelText('Play');
      await fireEvent.press(screen.getByLabelText('Shuffle'));
      await screen.findByRole('button', { name: 'Shuffle', selected: true });
      const pausedPlayback = await fetchPlaybackState();
      expect(pausedPlayback).toMatchObject({ isPlaying: false, shuffleEnabled: true });

      await fireEvent.press(screen.getByText('Winter Wonderland'));
      await screen.findByLabelText('Pause');
      const newPlayback = await fetchPlaybackState();
      expect(newPlayback).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true });

      await fireEvent.press(screen.getByText('Winter Wonderland'));
      await screen.findByLabelText('Play');
      const finalPlayback = await fetchPlaybackState();
      expect(finalPlayback.isPlaying).toBe(false);
    });

    it('shows the live section selected by the listener', async () => {
      await openSearch('/search/artist/laufey');
      await screen.findByText('36.2M monthly listeners');

      await fireEvent.press(screen.getByText('Clips'));
      await screen.findByText('Behind the Scenes at Studio');

      await fireEvent.press(screen.getByText('Events'));
      await screen.findByText(/Royal Albert Hall/);

      await fireEvent.press(screen.getByText('Merch'));
      await screen.findByText('A Very Laufey Holiday Vinyl');

      await fireEvent.press(screen.getByText('Music'));
      await screen.findByText('937,554,546');
    });
  });
});
