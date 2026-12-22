import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';
import SearchHome from '@/screens/search-home';
import { SearchResults } from '@/screens/search-results';
import { ArtistProfile } from '@/screens/artist-profile';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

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

  let queryClient: QueryClient;

  beforeEach(async () => {
    const reset = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, { method: 'POST' });
    expect(reset.ok).toBe(true);

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: Infinity,
        },
      },
    });
  });

  afterEach(() => queryClient.clear());

  function wrap(content: ReactNode) {
    return (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <QueryClientProvider client={queryClient}>
          {content}
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  describe('Search', () => {
    it('renders the viewer and all discovery groups', async () => {
      await render(wrap(<SearchHome />));

      expect(await screen.findByText('What do you want to listen to?')).toBeOnTheScreen();
      expect(screen.getByLabelText('Alex')).toBeOnTheScreen();
      expect(screen.getByText('Audiobooks')).toBeOnTheScreen();
      expect(screen.getByText('#avoidant')).toBeOnTheScreen();
      expect(screen.getByText('2025 in Music')).toBeOnTheScreen();
    });

    it('updates results as the query and each filter change', async () => {
      await render(wrap(<SearchResults initialQuery="laufey" />));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();

      const filters = [
        ['Songs', 'Falling Behind'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ];
      for (const [label, result] of filters) {
        await fireEvent.press(screen.getByRole('button', { name: label }));
        await waitFor(() => expect(screen.queryByText('Featuring Laufey')).toBeNull());
        expect(await screen.findByText(result)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: label, selected: true })).toBeOnTheScreen();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Profiles' }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByLabelText('Search catalog'), 'winter wonderland');
      expect(await screen.findByText('Winter Wonderland')).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByLabelText('Search catalog'), 'no-match-123');
      expect(await screen.findByText('No results found')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      expect(await screen.findByText('Search for something to listen to')).toBeOnTheScreen();
    });

    it('shows an HTTP error and reloads on retry', async () => {
      const baseUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
      try {
        await render(wrap(<SearchResults initialQuery="laufey" />));
        expect(await screen.findByText('Unable to load search results.')).toBeOnTheScreen();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
      }
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
    });
  });

  describe('Artist profile', () => {
    it('shares follow, track and event saves with search results', async () => {
      const result = await render(wrap(<SearchResults initialQuery="laufey" />));
      await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
      expect(await screen.findByRole('button', { name: 'Following' })).toBeOnTheScreen();

      for (const item of ['From The Start', 'Madison Square Garden, New York']) {
        await fireEvent.press(screen.getByRole('button', { name: `Save ${item} to Library` }));
        expect(await screen.findByRole('button', { name: `Remove ${item} from Library` })).toBeOnTheScreen();
      }

      await result.rerender(wrap(<ArtistProfile slug="laufey" />));
      expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
      expect(screen.getByText('937,554,546')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Following' })).toBeOnTheScreen();
      const profile = await fetchArtistProfile('laufey');
      expect(profile.popularTracks.find((track) => track.title === 'From The Start')?.isSaved).toBe(true);

      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Remove Madison Square Garden, New York from Library' }));
      expect(await screen.findByRole('button', { name: 'Save Madison Square Garden, New York to Library' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();

      await result.rerender(wrap(<SearchResults initialQuery="laufey" />));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Save Madison Square Garden, New York to Library' })).toBeOnTheScreen();
    });

    it('switches artist sections and updates playback on the server', async () => {
      await render(wrap(<ArtistProfile slug="laufey" />));
      const play = await screen.findByRole('button', { name: 'Play' });
      await fireEvent.press(play);
      expect(await screen.findByRole('button', { name: 'Pause' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'From The Start', selected: true })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
      expect(await screen.findByRole('button', { name: 'Play' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: true })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Lover Girl' }));
      expect(await screen.findByRole('button', { name: 'Lover Girl', selected: true })).toBeOnTheScreen();
      expect(await fetchPlaybackState()).toEqual({ activeTrackId: 'track_lover_girl', isPlaying: true, shuffleEnabled: true });

      const sections = [
        ['Clips', 'Behind the Scenes at Studio'],
        ['Events', 'Event • Royal Albert Hall, London'],
        ['Merch', '$34.00'],
        ['Music', 'Popular'],
      ];
      for (const [tab, content] of sections) {
        await fireEvent.press(screen.getByRole('tab', { name: tab }));
        expect(screen.getByText(content)).toBeOnTheScreen();
      }
    });
  });
});
