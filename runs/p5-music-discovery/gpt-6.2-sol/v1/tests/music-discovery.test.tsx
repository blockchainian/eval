import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import IndexRoute from '@/app/index';
import TabsLayout from '@/app/(tabs)/_layout';
import CreateRoute from '@/app/(tabs)/create';
import HomeRoute from '@/app/(tabs)/home';
import LibraryRoute from '@/app/(tabs)/library';
import SearchLayout from '@/app/(tabs)/search/_layout';
import SearchRoute from '@/app/(tabs)/search/index';
import SearchResultsRoute from '@/app/(tabs)/search/results';
import ArtistRoute from '@/app/(tabs)/search/artist/[slug]';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

// Expo Router loads this adapter in Jest. The bundled mock initializes a native CSS
// event handler that Jest cannot run. The assertions exercise routes and HTTP state.
jest.mock('react-native-reanimated/mock', () => ({
  default: { createAnimatedComponent: (component: unknown) => component },
  useReducedMotion: () => true,
}));

function DiscoveryTestLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false }} />
    </QueryClientProvider>
  );
}

const routes = {
  '_layout': DiscoveryTestLayout,
  index: IndexRoute,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/create': CreateRoute,
  '(tabs)/home': HomeRoute,
  '(tabs)/library': LibraryRoute,
  '(tabs)/search/_layout': SearchLayout,
  '(tabs)/search/index': SearchRoute,
  '(tabs)/search/results': SearchResultsRoute,
  '(tabs)/search/artist/[slug]': ArtistRoute,
};

function renderDiscovery(initialUrl: string) {
  return renderRouter(routes, { initialUrl });
}

async function pressButton(name: string) {
  const button = await screen.findByRole('button', { name, disabled: false });
  await fireEvent.press(button);
}

async function pressArtistTab(name: string) {
  await fireEvent.press(screen.getByRole('tab', { name }));
}

async function openArtistResult() {
  const artistResult = await screen.findByTestId('top-artist');
  await fireEvent.press(artistResult);
  await screen.findByText('36.2M monthly listeners');
}

describe('Music discovery', () => {
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  let apiProcess: ChildProcess;
  let apiUrl: string;

  beforeAll(async () => {
    apiProcess = spawn(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import { createMockApiServer } from './mock-api/server.ts';
          const server = createMockApiServer();
          server.listen(0, '127.0.0.1', () => process.send(server.address().port));
        `,
      ],
      { cwd: path.resolve(__dirname, '..'), stdio: ['ignore', 'ignore', 'inherit', 'ipc'] },
    );

    const port = await new Promise<number>((resolve, reject) => {
      apiProcess.once('error', reject);
      apiProcess.once('exit', (code) => reject(new Error(`Mock API exited with code ${code}`)));
      apiProcess.once('message', (message) => {
        if (typeof message === 'number') {
          resolve(message);
        } else {
          reject(new Error('Mock API did not report a listening port.'));
        }
      });
    });
    apiUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = apiUrl;
    const response = await fetch(`${apiUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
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

    if (apiProcess?.pid && apiProcess.exitCode === null && apiProcess.signalCode === null) {
      await new Promise<void>((resolve) => {
        apiProcess.once('exit', () => resolve());
        apiProcess.kill('SIGTERM');
      });
    }
  });

  describe('Search navigation and initial content', () => {
    it('loads discovery, search results, and the artist profile through their routes', async () => {
      const navigation = await renderDiscovery('/');

      expect(await screen.findByText('What do you want to listen to?')).toBeVisible();
      expect(navigation.getPathname()).toBe('/search');
      expect(screen.getByText('A')).toBeVisible();
      expect(screen.getByText('Music for you')).toBeVisible();
      expect(screen.getByText('2025 in Music')).toBeVisible();

      const musicTile = screen.getByRole('button', { name: 'Music' });
      await fireEvent.press(musicTile);
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
      expect(navigation.getPathname()).toBe('/search/results');
      expect(navigation.getSearchParams()).toMatchObject({ q: 'laufey' });
      expect(screen.getByText('This Is Laufey')).toBeVisible();
      expect(screen.getByText('From The Start')).toBeVisible();

      await openArtistResult();
      expect(navigation.getPathname()).toBe('/search/artist/laufey');
      expect(screen.getByText('Popular')).toBeVisible();
      expect(screen.getByText('937,554,546')).toBeVisible();
    });
  });

  describe('Live search', () => {
    it('queries while editing, reports unmatched text, and clears back to the prompt', async () => {
      const navigation = await renderDiscovery('/search');
      await pressButton('What do you want to listen to?');

      expect(await screen.findByText('Search for something to get started.')).toBeVisible();
      const queryInput = screen.getByTestId('search-query');
      await fireEvent.changeText(queryInput, 'falling behind');
      expect(await screen.findByText('Falling Behind')).toBeVisible();

      await fireEvent.changeText(queryInput, 'no such artist');
      expect(await screen.findByText('No results found.')).toBeVisible();
      await pressButton('Clear search');
      expect(await screen.findByText('Search for something to get started.')).toBeVisible();
      expect(screen.getByTestId('search-query')).toHaveDisplayValue('');

      await pressButton('Cancel');
      expect(navigation.getPathname()).toBe('/search');
    });

    it('shows a network response error and can retry successfully', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${apiUrl}/unavailable`;
      await renderDiscovery('/search/results?q=laufey');

      expect(await screen.findByText('Unable to load search results.')).toBeVisible();
      expect(screen.queryByText('No results found.')).toBeNull();
      process.env.EXPO_PUBLIC_API_URL = apiUrl;
      await pressButton('Try again');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
    });

    it('switches between every API filter and returns to all results', async () => {
      await renderDiscovery('/search/results?q=laufey');
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();

      const filteredResults = [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ] as const;

      for (const [filterName, resultTitle] of filteredResults) {
        await fireEvent.press(screen.getByRole('button', { name: filterName }));
        expect(await screen.findByText(resultTitle)).toBeVisible();
        expect(screen.getByRole('button', { name: filterName, selected: true })).toBeVisible();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Profiles', selected: true }));
      expect(await screen.findByText('Featuring Laufey')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Profiles', selected: false })).toBeVisible();
    });
  });

  describe('Shared artist and library state', () => {
    it('keeps follow changes synchronized between search and the profile', async () => {
      await renderDiscovery('/search/results?q=laufey');

      await pressButton('Follow');
      expect(await screen.findByRole('button', { name: 'Following' })).toBeVisible();
      await openArtistResult();
      expect(screen.getByRole('button', { name: 'Following' })).toBeVisible();

      await pressButton('Following');
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeVisible();
      await pressButton('Back');
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeVisible();
      const profile = await fetchArtistProfile('laufey');
      expect(profile.isFollowing).toBe(false);
    });

    it('keeps the upcoming event saved across search and artist Events', async () => {
      await renderDiscovery('/search/results?q=laufey');
      const venue = 'Madison Square Garden, New York';
      const saveEvent = `Save ${venue}`;
      const unsaveEvent = `Remove ${venue} from saved items`;

      await pressButton(saveEvent);
      expect(await screen.findByRole('button', { name: unsaveEvent })).toBeVisible();
      await openArtistResult();
      await pressArtistTab('Events');
      expect(screen.getByRole('button', { name: unsaveEvent })).toBeVisible();

      await pressButton(unsaveEvent);
      expect(await screen.findByRole('button', { name: saveEvent })).toBeVisible();
      await pressButton('Back');
      expect(await screen.findByRole('button', { name: saveEvent })).toBeVisible();
    });
  });

  describe('Artist tabs and controls', () => {
    it('switches between all four artist content sections', async () => {
      await renderDiscovery('/search/artist/laufey');
      expect(await screen.findByText('Popular')).toBeVisible();

      await pressArtistTab('Clips');
      expect(screen.getByText('Behind the Scenes at Studio')).toBeVisible();
      await pressArtistTab('Events');
      expect(screen.getByText('Event • Royal Albert Hall, London')).toBeVisible();
      await pressArtistTab('Merch');
      expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeVisible();
      await pressArtistTab('Music');
      expect(screen.getByText('Popular')).toBeVisible();
    });

    it('starts at track one, pauses, and plays the selected track', async () => {
      await renderDiscovery('/search/artist/laufey');
      await pressButton('Play');
      expect(await screen.findByRole('button', { name: 'Pause' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'From The Start', selected: true })).toBeVisible();
      const firstTrackPlayback = await fetchPlaybackState();
      expect(firstTrackPlayback).toMatchObject({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });

      await pressButton('Pause');
      expect(await screen.findByRole('button', { name: 'Play' })).toBeVisible();
      const pausedPlayback = await fetchPlaybackState();
      expect(pausedPlayback.isPlaying).toBe(false);

      await pressButton('Winter Wonderland');
      expect(await screen.findByRole('button', { name: 'Pause' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Winter Wonderland', selected: true })).toBeVisible();
      const selectedTrackPlayback = await fetchPlaybackState();
      expect(selectedTrackPlayback).toMatchObject({
        activeTrackId: 'track_winter_wonderland',
        isPlaying: true,
      });

      await pressButton('Winter Wonderland');
      expect(await screen.findByRole('button', { name: 'Play' })).toBeVisible();
    });

    it('toggles shuffle and persists the control state', async () => {
      await renderDiscovery('/search/artist/laufey');
      await pressButton('Shuffle');
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: true })).toBeVisible();
      const shuffledPlayback = await fetchPlaybackState();
      expect(shuffledPlayback.shuffleEnabled).toBe(true);

      await pressButton('Shuffle');
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: false })).toBeVisible();
      const unshuffledPlayback = await fetchPlaybackState();
      expect(unshuffledPlayback.shuffleEnabled).toBe(false);
    });
  });
});
