import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import SearchDiscoverScreen from '@/app/(tabs)/search/index';
import SearchResults from '@/app/(tabs)/search/results';
import ArtistProfile from '@/app/(tabs)/search/artist/[slug]';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

async function openScreen(initialUrl: string) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { gcTime: 0 },
    },
  });

  await renderRouter({
    'search/index': SearchDiscoverScreen,
    'search/results': SearchResults,
    'search/artist/[slug]': ArtistProfile,
  }, {
    initialUrl,
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  jest.useRealTimers();
}

async function press(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name }));
}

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

describe('Music discovery', () => {
  let apiProcess: ChildProcess | null = null;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    const port = await findAvailablePort();
    const baseUrl = `http://127.0.0.1:${port}`;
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

  beforeEach(async () => {
    const reset = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, { method: 'POST' });
    expect(await reset.json()).toEqual({ ok: true });
  });

  describe('Search', () => {
    it('opens a discovery recommendation with its query and featured playlists', async () => {
      await openScreen('/search');
      await screen.findByText('What do you want to listen to?');
      expect(screen.getByText('Audiobooks')).toBeOnTheScreen();
      expect(screen.getByText('2025 in Music')).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Music for you'));

      await screen.findByText('Featuring Laufey');
      expect(screen.getByDisplayValue('laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
    });

    it('distinguishes empty input, no matches, and matches as the query changes', async () => {
      await openScreen('/search/results');
      await screen.findByText('Search for music');
      const input = screen.getByLabelText('Search');
      await fireEvent.changeText(input, 'nonexistent query');
      await screen.findByText('No results');
      await fireEvent.changeText(input, 'falling behind');
      await screen.findByText('Falling Behind');
      expect(screen.queryByText('No results')).toBeNull();
      await press('Clear search');
      await screen.findByText('Search for music');
      expect(screen.queryByText('Falling Behind')).toBeNull();
    });

    it('filters the catalog and restores all results by tapping the active filter', async () => {
      await openScreen('/search/results?q=laufey');
      await screen.findByText('Featuring Laufey');
      for (const [filter, result] of [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ]) {
        await fireEvent.press(screen.getByText(filter));
        await screen.findByText(result);
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }
      await fireEvent.press(screen.getByText('Profiles'));
      await screen.findByText('Featuring Laufey');
      expect(screen.getByText('From The Start')).toBeOnTheScreen();
      expect(screen.queryByText('Laufey Listeners Club')).toBeNull();
    });

    it('recovers from an HTTP error on retry', async () => {
      const baseUrl = process.env.EXPO_PUBLIC_API_URL;
      try {
        process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
        await openScreen('/search/results?q=laufey');
        await screen.findByText('Unable to load search results.');
        expect(screen.queryByText('No results')).toBeNull();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
      }
      await press('Retry');
      await screen.findByText('Featuring Laufey');
    });
  });

  describe('Library', () => {
    it('shares follow, song and event state between results and the artist', async () => {
      await openScreen('/search/results?q=laufey');
      await press('Follow');
      await screen.findByText('Following');
      await press('Save Laufey');
      await screen.findByLabelText('Remove Laufey from Library');
      await press('Save From The Start');
      await screen.findByLabelText('Remove From The Start from Library');
      await press('Laufey');

      await screen.findByText('36.2M monthly listeners');
      await press('Following');
      await screen.findByText('Follow');
      await press('Remove From The Start from Library');
      await waitFor(() => expect(screen.queryByLabelText('Remove From The Start from Library')).toBeNull());
      await fireEvent.press(screen.getByText('Events'));
      await press('Remove Madison Square Garden, New York from Library');
      await screen.findByLabelText('Save Madison Square Garden, New York');
      const profile = await fetchArtistProfile('laufey');
      expect(profile.isFollowing).toBe(false);
      expect(profile.popularTracks[0].isSaved).toBe(false);
      expect(profile.events[0].isSaved).toBe(false);

      await press('Back');
      await screen.findByText('Featuring Laufey');
      await screen.findByLabelText('Save Laufey');
      expect(screen.getByLabelText('Save From The Start')).toBeOnTheScreen();
      expect(screen.getByText('Follow')).toBeOnTheScreen();
    });
  });

  describe('Artist', () => {
    it('switches among all four sections', async () => {
      await openScreen('/search/artist/laufey');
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

    it('plays the first track, shuffles, pauses and toggles a selected track', async () => {
      await openScreen('/search/artist/laufey');
      await press('Play');
      await screen.findByLabelText('Pause');
      expect(await fetchPlaybackState()).toEqual({
        activeTrackId: 'track_from_the_start', isPlaying: true, shuffleEnabled: false,
      });
      await press('Shuffle');
      await screen.findByRole('button', { name: 'Shuffle', selected: true });
      await press('Pause');
      await screen.findByLabelText('Play');
      expect(await fetchPlaybackState()).toMatchObject({ isPlaying: false, shuffleEnabled: true });

      await press('Winter Wonderland');
      await screen.findByLabelText('Pause');
      expect(await fetchPlaybackState()).toEqual({
        activeTrackId: 'track_winter_wonderland', isPlaying: true, shuffleEnabled: true,
      });
      await press('Winter Wonderland');
      await screen.findByLabelText('Play');
      expect((await fetchPlaybackState()).isPlaying).toBe(false);
    });
  });
});
