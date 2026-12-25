import { fork, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

describe('Music discovery', () => {
  let apiProcess: ChildProcess;
  let baseUrl: string;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    apiProcess = fork(path.resolve(__dirname, 'api-server.mjs'));
    [baseUrl] = await once(apiProcess, 'message');
    process.env.EXPO_PUBLIC_API_URL = baseUrl;
  });

  afterAll(async () => {
    if (previousApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
    }

    if (apiProcess.connected) {
      const exited = once(apiProcess, 'exit');
      apiProcess.disconnect();
      await exited;
    }
  });

  beforeEach(async () => {
    const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
  });

  async function openSearch(initialUrl: string) {
    const client = new QueryClient({
      defaultOptions: {
        queries: { gcTime: 0, retry: false },
        mutations: { gcTime: 0 },
      },
    });
    function TestLayout() {
      return (
        <QueryClientProvider client={client}>
          <Stack screenOptions={{ headerShown: false }} />
        </QueryClientProvider>
      );
    }

    const router = await renderRouter(
      { appDir: './src/app', overrides: { _layout: TestLayout } },
      { initialUrl },
    );
    // Expo Router enables fake timers, but the local server uses real I/O.
    jest.useRealTimers();
    return router;
  }

  describe('Discovery', () => {
    it('opens a discovery card with its catalog query', async () => {
      const router = await openSearch('/search');
      await screen.findByText('What do you want to listen to?');
      expect(screen.getByText('Audiobooks')).toBeVisible();
      expect(screen.getByText('2025 in Music')).toBeVisible();

      await fireEvent.press(screen.getByText('#avoidant'));
      await screen.findByText('Falling Behind');
      expect(router.getSearchParams()).toMatchObject({ q: 'falling behind' });
    });
  });

  describe('Search', () => {
    it('searches on edit, clears the results and cancels back to discovery', async () => {
      await openSearch('/search');
      const searchBar = await screen.findByText('What do you want to listen to?');
      await fireEvent.press(searchBar);
      await screen.findByText('Search for music');

      const input = screen.getByLabelText('Search');
      expect(input).toHaveProp('autoFocus', true);
      await fireEvent.changeText(input, 'winter');
      await screen.findByText('Winter Wonderland');

      await fireEvent.changeText(input, 'no matches here');
      await screen.findByText('No results');
      expect(screen.queryByText('Winter Wonderland')).toBeNull();

      await fireEvent.press(screen.getByLabelText('Clear search'));
      await screen.findByText('Search for music');
      expect(input).toHaveDisplayValue('');
      await fireEvent.press(screen.getByText('Cancel'));
      await screen.findByText('Start browsing');
    });

    it('filters the catalog and restores the full results on a second tap', async () => {
      await openSearch('/search/results?q=laufey');
      await screen.findByText('Featuring Laufey');
      expect(screen.getByDisplayValue('laufey')).toHaveProp('autoFocus', false);
      expect(screen.getByText('This Is Laufey')).toBeVisible();

      const filters = [
        ['Songs', 'Falling Behind'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Laufey Radio'],
        ['Profiles', 'Laufey Listeners Club'],
      ];
      for (const [label, expectedResult] of filters) {
        await fireEvent.press(screen.getByText(label));
        await screen.findByText(expectedResult);
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }

      await fireEvent.press(screen.getByText('Profiles'));
      await screen.findByText('Featuring Laufey');
      expect(screen.getByText('From The Start')).toBeVisible();
      expect(screen.queryByText('Laufey Listeners Club')).toBeNull();
    });

    it('recovers from a real HTTP 404 when the API URL is restored', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
      try {
        await openSearch('/search/results?q=laufey');
        await screen.findByText('Unable to load search results.');
        expect(screen.queryByText('No results')).toBeNull();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = baseUrl;
      }

      await fireEvent.press(screen.getByText('Retry'));
      await screen.findByText('Featuring Laufey');
    });
  });

  describe('Library and following', () => {
    it('shares follow changes between results and the artist profile', async () => {
      await openSearch('/search/results?q=laufey');
      const follow = await screen.findByText('Follow');
      await fireEvent.press(follow);
      await screen.findByText('Following');

      await fireEvent.press(screen.getByText('Artist'));
      await screen.findByText('36.2M monthly listeners');
      const artist = await fetchArtistProfile('laufey');
      expect(artist.isFollowing).toBe(true);

      await fireEvent.press(screen.getByText('Following'));
      await screen.findByText('Follow');
      await fireEvent.press(screen.getByLabelText('Back'));
      await screen.findByText('Featuring Laufey');
      await screen.findByText('Follow');
      const updatedArtist = await fetchArtistProfile('laufey');
      expect(updatedArtist.isFollowing).toBe(false);
    });

    it('persists saved tracks and synchronizes event removal back to results', async () => {
      await openSearch('/search/results?q=laufey');
      const saveTrack = await screen.findByLabelText('Save From The Start');
      await fireEvent.press(saveTrack);
      await screen.findByLabelText('Remove From The Start');

      const venue = 'Madison Square Garden, New York';
      await fireEvent.press(screen.getByLabelText(`Save ${venue}`));
      await screen.findByLabelText(`Remove ${venue}`);
      await fireEvent.press(screen.getByText('Artist'));
      await screen.findByText('Popular');
      const artist = await fetchArtistProfile('laufey');
      expect(artist.popularTracks[0].isSaved).toBe(true);

      await fireEvent.press(screen.getByText('Events'));
      await screen.findByText(/Royal Albert Hall/);
      await fireEvent.press(screen.getByLabelText(`Remove ${venue}`));
      await screen.findByLabelText(`Save ${venue}`);
      await fireEvent.press(screen.getByLabelText('Back'));
      await screen.findByText('Featuring Laufey');
      await screen.findByLabelText(`Save ${venue}`);
    });
  });

  describe('Artist profile', () => {
    it('shows the chosen section and returns to popular tracks', async () => {
      await openSearch('/search/artist/laufey');
      await screen.findByText('937,554,546');

      await fireEvent.press(screen.getByText('Clips'));
      await screen.findByText('Behind the Scenes at Studio');
      expect(screen.queryByText('Popular')).toBeNull();

      await fireEvent.press(screen.getByText('Merch'));
      await screen.findByText('From The Start Canvas Tote');
      expect(screen.getByText('$28.00')).toBeVisible();

      await fireEvent.press(screen.getByText('Music'));
      await screen.findByText('From The Start');
      expect(screen.queryByText('From The Start Canvas Tote')).toBeNull();
    });

    it('plays the first track, pauses and toggles a newly selected track', async () => {
      await openSearch('/search/artist/laufey');
      const play = await screen.findByLabelText('Play');
      await fireEvent.press(play);
      const pause = await screen.findByLabelText('Pause');
      const playing = await fetchPlaybackState();
      expect(playing).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(pause);
      await screen.findByLabelText('Play');
      const paused = await fetchPlaybackState();
      expect(paused.isPlaying).toBe(false);

      await fireEvent.press(screen.getByText('Winter Wonderland'));
      await screen.findByLabelText('Pause');
      const selected = screen.getByRole('button', { name: 'Winter Wonderland', selected: true });
      const nextTrack = await fetchPlaybackState();
      expect(nextTrack).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true });

      await fireEvent.press(selected);
      await screen.findByLabelText('Play');
      const pausedTrack = await fetchPlaybackState();
      expect(pausedTrack).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: false });
    });

    it('toggles shuffle independently of playback', async () => {
      await openSearch('/search/artist/laufey');
      await screen.findByLabelText('Shuffle');
      for (const enabled of [true, false]) {
        await fireEvent.press(screen.getByLabelText('Shuffle'));
        await screen.findByRole('button', { name: 'Shuffle', selected: enabled });
        const playback = await fetchPlaybackState();
        expect(playback).toMatchObject({ shuffleEnabled: enabled, isPlaying: false });
      }
    });
  });
});
