import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { fetchArtistProfile, fetchPlaybackState, searchCatalog } from '@/lib/api/client';

// Expo Router's Jest fallback omits this native accessibility hook.
Object.assign(jest.requireMock('react-native-reanimated'), { useReducedMotion: () => true });

async function openApp(initialUrl: string) {
  await renderRouter(path.resolve(__dirname, '../src/app'), { initialUrl });
}

async function press(label: string) {
  await fireEvent.press(await screen.findByLabelText(label));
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

describe('Music Discovery', () => {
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
    it('opens the query attached to a discovery card and returns on Cancel', async () => {
      await openApp('/search');
      expect(await screen.findByText('What do you want to listen to?')).toBeVisible();
      expect(screen.getByText('Audiobooks')).toBeVisible();
      expect(screen.getByText('2025 in Music')).toBeVisible();
      await fireEvent.press(screen.getByText('#avoidant'));

      expect(await screen.findByText('Falling Behind')).toBeVisible();
      expect(screen.getByDisplayValue('falling behind')).toBeVisible();
      await press('Cancel');
      expect(await screen.findByText('Music for you')).toBeVisible();
    });

    it('updates the catalog as the user types, filters and clears', async () => {
      await openApp('/search/results');
      expect(await screen.findByText('Search for music')).toBeVisible();
      await fireEvent.changeText(screen.getByRole('search'), 'missing song');
      expect(await screen.findByText(/No results/)).toBeVisible();
      await fireEvent.changeText(screen.getByRole('search'), 'laufey');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();

      for (const [filter, match, excluded] of [
        ['Songs', 'Winter Wonderland', 'A Very Laufey Holiday'],
        ['Artists', 'Artist', 'From The Start'],
        ['Albums', 'A Very Laufey Holiday', 'Artist'],
        ['Playlists', 'Laufey Radio', 'A Very Laufey Holiday'],
        ['Profiles', 'Laufey Listeners Club', 'Laufey Radio'],
      ]) {
        await press(filter);
        expect(await screen.findByText(match)).toBeVisible();
        expect(screen.queryByText(excluded)).toBeNull();
      }

      await press('Profiles');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
      expect(screen.getByText('From The Start')).toBeVisible();
      await press('Clear search');
      expect(await screen.findByText('Search for music')).toBeVisible();
      expect(screen.queryByText('From The Start')).toBeNull();
    });

    it('recovers from an HTTP error on retry', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
      await openApp('/search/results?q=laufey');
      expect(await screen.findByText('Unable to load search results.')).toBeVisible();

      process.env.EXPO_PUBLIC_API_URL = baseUrl;
      await press('Retry');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
    });
  });

  describe('Artist profile', () => {
    it('shares follows and event saves with search in both directions', async () => {
      await openApp('/search/results?q=laufey');
      await press('Follow');
      expect(await screen.findByText('Following')).toBeVisible();
      await press('Save Laufey');
      expect(await screen.findByLabelText('Remove Laufey')).toBeVisible();
      const artist = await fetchArtistProfile('laufey');
      expect(artist.isFollowing).toBe(true);
      expect(artist.events[0].isSaved).toBe(true);

      await press('Laufey');
      expect(await screen.findByText(artist.monthlyListenersLabel)).toBeVisible();
      await press('Following');
      expect(await screen.findByText('Follow')).toBeVisible();
      await fireEvent.press(screen.getByText('Events'));
      expect(await screen.findByText(artist.events[0].subtitle)).toBeVisible();
      await press('Remove Laufey');
      await waitFor(async () => {
        const results = await searchCatalog('laufey');
        expect(results.topArtist?.isFollowing).toBe(false);
        expect(results.upcomingEvent?.isSaved).toBe(false);
      });

      await press('Back');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
      expect(await screen.findByLabelText('Save Laufey')).toBeVisible();
      expect(screen.getByText('Follow')).toBeVisible();
    });

    it('switches sections and controls the active track and shuffle', async () => {
      const { clips, merch, popularTracks } = await fetchArtistProfile('laufey');
      const [first, second] = popularTracks;
      await openApp('/search/artist/laufey');
      expect(await screen.findByText(first.playCountDisplay)).toBeVisible();
      for (const [tab, title] of [
        ['Clips', clips[0].title],
        ['Merch', merch[0].title],
        ['Music', first.title],
      ]) {
        await fireEvent.press(screen.getByText(tab));
        expect(await screen.findByText(title)).toBeVisible();
      }

      await press('Play');
      expect(await screen.findByLabelText(`Pause ${first.title}`)).toBeVisible();
      expect(screen.getByText(first.title)).toHaveStyle({ color: '#1ED860' });
      expect(await fetchPlaybackState()).toMatchObject({ activeTrackId: first.id, isPlaying: true });
      await press('Pause');
      expect(await screen.findByLabelText('Play')).toBeVisible();
      expect((await fetchPlaybackState()).isPlaying).toBe(false);

      await press('Shuffle');
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: true })).toBeVisible();
      await press(`Play ${second.title}`);
      expect(await screen.findByLabelText(`Pause ${second.title}`)).toBeVisible();
      expect(await fetchPlaybackState()).toEqual({
        activeTrackId: second.id,
        isPlaying: true,
        shuffleEnabled: true,
      });

      await press(`Pause ${second.title}`);
      expect(await screen.findByLabelText('Play')).toBeVisible();
      expect(screen.getByText(second.title)).not.toHaveStyle({ color: '#1ED860' });
      await press('Shuffle');
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: false })).toBeVisible();
      expect(await fetchPlaybackState()).toEqual({
        activeTrackId: second.id,
        isPlaying: false,
        shuffleEnabled: false,
      });
    });
  });
});
