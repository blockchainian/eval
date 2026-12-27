import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { configure, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

const resultsUrl = '/search/results?q=laufey';
const artistUrl = '/search/artist/laufey';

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
    // renderRouter advances virtual time while the API server runs in real time.
    configure({ asyncUtilTimeout: 10_000 });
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
    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/reset`, {
      method: 'POST',
    });
    expect(response.ok).toBe(true);
  });

  describe('Search home', () => {
    it('loads the discover feed at launch and opens the selected card query', async () => {
      const app = await renderRouter('./src/app');
      const placeholder = await screen.findByText('What do you want to listen to?');
      expect(placeholder).toBeVisible();
      expect(app.getPathname()).toBe('/search');
      expect(screen.getByText('Music')).toBeVisible();

      await fireEvent.press(screen.getByText('#avoidant'));
      const song = await screen.findByText('Falling Behind');
      expect(song).toBeVisible();
      expect(screen.getByDisplayValue('falling behind')).toBeVisible();
    });
  });

  describe('Search results', () => {
    it('updates the results while typing, clears the query and cancels', async () => {
      const app = await renderRouter('./src/app', { initialUrl: '/search' });
      const searchBar = await screen.findByText('What do you want to listen to?');
      await fireEvent.press(searchBar);
      await screen.findByText('Search for music');

      const input = screen.getByDisplayValue('');
      await fireEvent.changeText(input, 'lover girl');
      const song = await screen.findByText('Lover Girl');
      expect(song).toBeVisible();
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.changeText(input, 'no-matching-track');
      await screen.findByText(/No results/);
      expect(screen.queryByText('Lover Girl')).toBeNull();

      await fireEvent.press(screen.getByLabelText('Clear search'));
      await screen.findByText('Search for music');
      expect(screen.getByDisplayValue('')).toBeVisible();
      await fireEvent.press(screen.getByText('Cancel'));
      expect(app.getPathname()).toBe('/search');
    });

    it('requests each filter and restores all results on a second tap', async () => {
      await renderRouter('./src/app', { initialUrl: resultsUrl });
      await screen.findByText('Featuring Laufey');
      expect(screen.getByDisplayValue('laufey')).toBeVisible();

      const filters = [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Follow'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Laufey Radio'],
        ['Profiles', 'Laufey Listeners Club'],
      ];
      for (const [label, match] of filters) {
        await fireEvent.press(screen.getByText(label));
        await screen.findByText(match);
        expect(screen.getByRole('button', { name: label, selected: true })).toBeVisible();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }

      await fireEvent.press(screen.getByText('Profiles'));
      await screen.findByText('Featuring Laufey');
      expect(screen.queryByText('Laufey Listeners Club')).toBeNull();
    });

    it('allows retry after an API error', async () => {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `${apiUrl}/missing`;
      try {
        await renderRouter('./src/app', { initialUrl: resultsUrl });
        await screen.findByText('Unable to load search results.');
        expect(screen.queryByText(/No results/)).toBeNull();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = apiUrl;
      }

      await fireEvent.press(screen.getByText('Retry'));
      const heading = await screen.findByText('Featuring Laufey');
      expect(heading).toBeVisible();
    });
  });

  describe('Library', () => {
    it('persists follow changes in both directions across the artist route', async () => {
      const app = await renderRouter('./src/app', { initialUrl: resultsUrl });
      const follow = await screen.findByText('Follow');
      await fireEvent.press(follow);
      await screen.findByText('Following');

      await fireEvent.press(screen.getByLabelText('Laufey'));
      await screen.findByText('36.2M monthly listeners');
      expect(app.getPathname()).toBe(artistUrl);
      const artist = await fetchArtistProfile('laufey');
      expect(artist.isFollowing).toBe(true);

      await fireEvent.press(screen.getByText('Following'));
      await screen.findByText('Follow');
      await fireEvent.press(screen.getByLabelText('Back'));
      await screen.findByText('Featuring Laufey');
      await screen.findByText('Follow');
      expect(app.getPathnameWithParams()).toBe(resultsUrl);
    });

    it('marks a saved song on the artist track list', async () => {
      await renderRouter('./src/app', { initialUrl: resultsUrl });
      const saveSong = await screen.findByLabelText('Save From The Start');
      await fireEvent.press(saveSong);
      await screen.findByLabelText('Remove From The Start');

      await fireEvent.press(screen.getByLabelText('Laufey'));
      const trackOptions = await screen.findByRole('button', {
        name: 'More options for From The Start',
        selected: true,
      });
      expect(trackOptions).toBeVisible();
      const artist = await fetchArtistProfile('laufey');
      expect(artist.popularTracks[0].isSaved).toBe(true);
    });

    it('syncs the event between search and the Events tab', async () => {
      await renderRouter('./src/app', { initialUrl: resultsUrl });
      const saveEvent = await screen.findByLabelText('Save Laufey Dec 12');
      await fireEvent.press(saveEvent);
      await screen.findByLabelText('Remove Laufey Dec 12');

      await fireEvent.press(screen.getByLabelText('Laufey'));
      const eventsTab = await screen.findByText('Events');
      await fireEvent.press(eventsTab);
      const savedEvent = await screen.findByLabelText('Remove Laufey Dec 12');
      await fireEvent.press(savedEvent);
      await screen.findByLabelText('Save Laufey Dec 12');

      await fireEvent.press(screen.getByLabelText('Back'));
      await screen.findByText('Featuring Laufey');
      const unsavedEvent = await screen.findByLabelText('Save Laufey Dec 12');
      expect(unsavedEvent).toBeVisible();
    });
  });

  describe('Artist profile', () => {
    it('switches between the artist sections', async () => {
      await renderRouter('./src/app', { initialUrl: artistUrl });
      await screen.findByText('937,554,546');

      await fireEvent.press(screen.getByText('Clips'));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeVisible();
      expect(screen.queryByText('937,554,546')).toBeNull();

      await fireEvent.press(screen.getByText('Merch'));
      expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeVisible();

      await fireEvent.press(screen.getByText('Music'));
      expect(screen.getByText('From The Start')).toBeVisible();
    });

    it('starts the first track, pauses, shuffles and toggles another track', async () => {
      await renderRouter('./src/app', { initialUrl: artistUrl });
      const play = await screen.findByLabelText('Play');
      await fireEvent.press(play);
      const pause = await screen.findByLabelText('Pause');
      const playing = await fetchPlaybackState();
      expect(playing).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(pause);
      await screen.findByLabelText('Play');
      const paused = await fetchPlaybackState();
      expect(paused.isPlaying).toBe(false);

      await fireEvent.press(screen.getByLabelText('Shuffle'));
      await screen.findByRole('button', { name: 'Shuffle', selected: true });
      const shuffled = await fetchPlaybackState();
      expect(shuffled.shuffleEnabled).toBe(true);

      await fireEvent.press(screen.getByText('Winter Wonderland'));
      await screen.findByLabelText('Pause');
      expect(screen.getByText('Winter Wonderland')).toHaveStyle({ color: '#1ED860' });
      const nextTrack = await fetchPlaybackState();
      expect(nextTrack).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true });

      await fireEvent.press(screen.getByText('Winter Wonderland'));
      await screen.findByLabelText('Play');
      const pausedTrack = await fetchPlaybackState();
      expect(pausedTrack.isPlaying).toBe(false);
    });
  });
});
