import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { getMockApiBaseUrl } from '@/config/env';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

const resultsUrl = '/search/results?q=laufey';
const artistUrl = '/search/artist/laufey';

async function pressButton(name: string) {
  const button = await screen.findByRole('button', { name });
  await fireEvent.press(button);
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
    const reset = await fetch(`${getMockApiBaseUrl()}/api/reset`, { method: 'POST' });
    expect(reset.status).toBe(200);
  });

  describe('Search home', () => {
    it('opens a populated search from a discovery card on launch', async () => {
      await renderRouter('src/app', { initialUrl: '/' });
      await screen.findByText('What do you want to listen to?');
      expect(screen.getByText('Podcasts')).toBeVisible();

      await fireEvent.press(screen.getByText('#avoidant'));
      await screen.findByText('Falling Behind');
      expect(screen.getByDisplayValue('falling behind')).toBeVisible();
    });

    it('opens an empty search from the search bar and cancels back to browsing', async () => {
      const app = await renderRouter('src/app', { initialUrl: '/search' });
      const searchBar = await screen.findByText('What do you want to listen to?');
      await fireEvent.press(searchBar);
      await screen.findByDisplayValue('');
      expect(app.getPathname()).toBe('/search/results');

      await pressButton('Cancel');
      await screen.findByText('Podcasts');
      expect(app.getPathname()).toBe('/search');
    });
  });

  describe('Search results', () => {
    it('updates matches while typing and clears back to an empty search', async () => {
      await renderRouter('src/app', { initialUrl: '/search/results' });
      await screen.findByText('What do you want to listen to?');
      const input = screen.getByLabelText('Search');

      await fireEvent.changeText(input, 'lover girl');
      await screen.findByText('Lover Girl');
      expect(screen.queryByText('From The Start')).toBeNull();

      await fireEvent.changeText(input, 'no such song');
      await screen.findByText('No results found');
      expect(screen.queryByText('Lover Girl')).toBeNull();

      await pressButton('Clear search');
      await screen.findByText('What do you want to listen to?');
      expect(screen.queryByText('No results found')).toBeNull();
      expect(screen.getByDisplayValue('')).toBeVisible();
    });

    it('switches catalog filters and restores all results on a second tap', async () => {
      await renderRouter('src/app', { initialUrl: resultsUrl });
      await screen.findByText('From The Start');
      expect(screen.getByDisplayValue('laufey')).toBeVisible();

      const filters = [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ];
      for (const [label, match] of filters) {
        await fireEvent.press(screen.getByText(label));
        await screen.findByText(match);
        expect(screen.queryByText('Event • Madison Square Garden, New York')).toBeNull();
      }

      await fireEvent.press(screen.getByText('Profiles'));
      await screen.findByText('From The Start');
      expect(screen.getByText('Artist')).toBeVisible();
      expect(screen.getByText('This Is Laufey')).toBeVisible();
    });

    it('recovers from an HTTP error when the user retries', async () => {
      const baseUrl = getMockApiBaseUrl();
      try {
        process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
        await renderRouter('src/app', { initialUrl: resultsUrl });
        await screen.findByText('Search failed');
        expect(screen.queryByText('No results found')).toBeNull();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
      }

      await pressButton('Retry');
      await screen.findByText('From The Start');
    });
  });

  describe('Library changes across routes', () => {
    it('follows from search and unfollows from the artist profile', async () => {
      await renderRouter('src/app', { initialUrl: resultsUrl });
      await pressButton('Follow');
      await screen.findByText('Following');

      await pressButton('Laufey');
      await screen.findByText('36.2M monthly listeners');
      const followedArtist = await fetchArtistProfile('laufey');
      expect(followedArtist.isFollowing).toBe(true);

      await pressButton('Following');
      await screen.findByText('Follow');
      await pressButton('Back');
      await screen.findByText('This Is Laufey');
      expect(screen.getByText('Follow')).toBeVisible();
      const unfollowedArtist = await fetchArtistProfile('laufey');
      expect(unfollowedArtist.isFollowing).toBe(false);
    });

    it('saves a song in search and removes it from popular tracks', async () => {
      await renderRouter('src/app', { initialUrl: resultsUrl });
      const saveLabel = 'Save From The Start to Library';
      const removeLabel = 'Remove From The Start from Library';
      await pressButton(saveLabel);
      await screen.findByLabelText(removeLabel);

      await pressButton('Laufey');
      await screen.findByText('937,554,546');
      const artist = await fetchArtistProfile('laufey');
      expect(artist.popularTracks[0].isSaved).toBe(true);

      await pressButton(removeLabel);
      await waitFor(() => expect(screen.queryByLabelText(removeLabel)).toBeNull());
      await pressButton('Back');
      await screen.findByLabelText(saveLabel);
      const updatedArtist = await fetchArtistProfile('laufey');
      expect(updatedArtist.popularTracks[0].isSaved).toBe(false);
    });

    it('shows a saved upcoming event in the artist event list', async () => {
      await renderRouter('src/app', { initialUrl: resultsUrl });
      await pressButton('Save Laufey to Library');
      await screen.findByLabelText('Remove Laufey from Library');

      await pressButton('Laufey');
      const eventsTab = await screen.findByRole('tab', { name: 'Events' });
      await fireEvent.press(eventsTab);
      await screen.findByLabelText('Remove Laufey from Library');
      expect(screen.getByLabelText('Save Laufey to Library')).toBeVisible();
    });
  });

  describe('Artist profile', () => {
    it('switches between clips, events, merchandise and popular songs', async () => {
      await renderRouter('src/app', { initialUrl: artistUrl });
      await screen.findByText('36.2M monthly listeners');

      const sections = [
        ['Clips', 'Behind the Scenes at Studio'],
        ['Events', /Royal Albert Hall/],
        ['Merch', 'A Very Laufey Holiday Vinyl'],
        ['Music', 'Winter Wonderland'],
      ] as const;
      for (const [name, match] of sections) {
        await fireEvent.press(screen.getByRole('tab', { name }));
        await screen.findByText(match);
        expect(screen.getByRole('tab', { name, selected: true })).toBeVisible();
      }
    });

    it('plays the first song, then pauses and toggles a different song', async () => {
      await renderRouter('src/app', { initialUrl: artistUrl });
      await pressButton('Play');
      await screen.findByRole('button', { name: 'Pause' });
      const initialPlayback = await fetchPlaybackState();
      expect(initialPlayback).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await pressButton('Pause');
      await screen.findByRole('button', { name: 'Play' });
      const pausedPlayback = await fetchPlaybackState();
      expect(pausedPlayback.isPlaying).toBe(false);

      await pressButton('Winter Wonderland');
      await screen.findByRole('button', { name: 'Winter Wonderland', selected: true });
      const nextPlayback = await fetchPlaybackState();
      expect(nextPlayback).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true });

      await pressButton('Winter Wonderland');
      await screen.findByRole('button', { name: 'Play' });
      const finalPlayback = await fetchPlaybackState();
      expect(finalPlayback.isPlaying).toBe(false);
    });

    it('keeps the shuffle button in sync with the server', async () => {
      await renderRouter('src/app', { initialUrl: artistUrl });
      for (const shuffleEnabled of [true, false]) {
        await pressButton('Shuffle');
        await screen.findByRole('button', { name: 'Shuffle', selected: shuffleEnabled });
        const playback = await fetchPlaybackState();
        expect(playback.shuffleEnabled).toBe(shuffleEnabled);
      }
    });
  });
});
