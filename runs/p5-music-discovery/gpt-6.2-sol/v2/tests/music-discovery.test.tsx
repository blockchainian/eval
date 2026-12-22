import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';
import SearchDiscoverScreen from '@/screens/search-discover-screen';
import SearchResultsScreen from '@/screens/search-results-screen';
import ArtistProfileScreen from '@/screens/artist-profile-screen';
import { fetchPlaybackState, searchCatalog } from '@/lib/api/client';

const API_URL = 'http://127.0.0.1:4202';
const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
let server: ChildProcess | undefined;
let queryClient: QueryClient;

async function startApi() {
  server = spawn(process.execPath, ['mock-api/server.ts'], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: '4202' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const api = server;

  await new Promise<void>((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('Mock API startup timed out')), 3000);
    api.once('error', reject);
    api.once('exit', (code) => {
      clearTimeout(deadline);
      reject(new Error('Mock API exited with code ' + code));
    });
    api.stdout?.once('data', () => {
      clearTimeout(deadline);
      resolve();
    });
  });
}

async function stopApi() {
  const api = server;
  server = undefined;
  if (api && api.exitCode === null && api.signalCode === null) {
    const exited = once(api, 'exit');
    api.kill();
    await exited;
  }
}

function ApiProvider({ children }: PropsWithChildren) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function openScreen(initialUrl: string) {
  return renderRouter({
    'search/index': SearchDiscoverScreen,
    'search/results': SearchResultsScreen,
    'search/artist/[slug]': ArtistProfileScreen,
  }, { initialUrl, wrapper: ApiProvider });
}

async function pressButton(name: string) {
  const button = await screen.findByRole('button', { name, disabled: false });
  await fireEvent.press(button);
}

beforeAll(async () => {
  process.env.EXPO_PUBLIC_API_URL = API_URL;
  await startApi();
});

beforeEach(async () => {
  const reset = await fetch(API_URL + '/api/reset', { method: 'POST' });
  expect(reset.ok).toBe(true);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});

afterEach(() => queryClient.clear());

afterAll(async () => {
  await stopApi();
  if (previousApiUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = previousApiUrl;
  }
});

describe('Discover navigation', () => {
  it('uses live discovery tiles to open results and the artist profile', async () => {
    await openScreen('/search');
    expect(await screen.findByText('What do you want to listen to?')).toBeVisible();
    expect(screen.getByText('Music for you')).toBeVisible();
    expect(screen.getByText('2025 in Podcasts')).toBeVisible();

    await pressButton('Music');
    expect(await screen.findByText('Featuring Laufey')).toBeVisible();
    expect(screen.getByText('Event • Madison Square Garden, New York')).toBeVisible();

    await pressButton('Laufey, verified artist');
    expect(await screen.findByText('36.2M monthly listeners')).toBeVisible();
    expect(screen.getByText('937,554,546')).toBeVisible();
  });
});

describe('Search results', () => {
  it('handles empty input and makes live catalog searches as the query changes', async () => {
    await openScreen('/search/results');
    expect(await screen.findByText('Search for music, artists, and more.')).toBeVisible();

    const searchInput = screen.getByLabelText('Search catalog');
    await fireEvent.changeText(searchInput, 'falling behind');
    expect(await screen.findByText('Falling Behind')).toBeVisible();

    await fireEvent.changeText(searchInput, 'no-results-expected');
    expect(await screen.findByText('No results')).toBeVisible();

    await pressButton('Clear search');
    expect(await screen.findByText('Search for music, artists, and more.')).toBeVisible();
  });

  it('re-queries when a filter is selected and when it is toggled off', async () => {
    await openScreen('/search/results?q=laufey');
    expect(await screen.findByText('Featuring Laufey')).toBeVisible();

    const filterResults = [
      ['Songs', 'Winter Wonderland'],
      ['Artists', 'Laufey'],
      ['Albums', 'A Very Laufey Holiday'],
      ['Playlists', 'Laufey Radio'],
      ['Profiles', 'Laufey Listeners Club'],
    ];
    for (const [filter, expectedTitle] of filterResults) {
      await pressButton(filter);
      expect(await screen.findByText(expectedTitle)).toBeVisible();
      expect(screen.getByRole('button', { name: filter, selected: true })).toBeVisible();
      expect(screen.queryByText('Featuring Laufey')).toBeNull();
    }

    await pressButton('Profiles');
    expect(await screen.findByText('Featuring Laufey')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Profiles', selected: false })).toBeVisible();
  });

  it('shows a request error and recovers after the real server restarts', async () => {
    await stopApi();
    try {
      await openScreen('/search/results?q=laufey');
      expect(await screen.findByText('Unable to load search results.')).toBeVisible();
      expect(screen.queryByText('No results')).toBeNull();
    } finally {
      await startApi();
    }

    await pressButton('Try again');
    expect(await screen.findByText('Featuring Laufey')).toBeVisible();
  });
});

describe('Artist state', () => {
  it('shares follow and saved track and event state in both directions', async () => {
    await openScreen('/search/results?q=laufey');
    const follow = await screen.findByRole('button', { name: 'Follow' });
    await fireEvent.press(follow);
    await screen.findByRole('button', { name: 'Following' });

    await pressButton('Save From The Start to Library');
    await screen.findByRole('button', { name: 'Remove From The Start from Library' });
    await pressButton('Save Laufey to Library');
    await screen.findByRole('button', { name: 'Remove Laufey from Library' });

    await pressButton('Laufey, verified artist');
    expect(await screen.findByRole('button', { name: 'Following' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'From The Start options', selected: true })).toBeVisible();

    await pressButton('Following');
    await screen.findByRole('button', { name: 'Follow' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
    await pressButton('Remove Laufey from Library');
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Save Laufey to Library' })).toHaveLength(2);
    });

    await pressButton('Back');
    expect(await screen.findByRole('button', { name: 'Follow' })).toBeVisible();
    await waitFor(async () => {
      const results = await searchCatalog('laufey');
      expect(results.upcomingEvent?.isSaved).toBe(false);
    });
    expect(await screen.findByRole('button', { name: 'Save Laufey to Library' })).toBeVisible();
  });

  it('renders live secondary tabs and changes playback through the server', async () => {
    await openScreen('/search/artist/laufey');
    await screen.findByText('Popular');

    await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
    expect(screen.getByText('Behind the Scenes at Studio')).toBeVisible();
    await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
    expect(screen.getByText('Event • Royal Albert Hall, London')).toBeVisible();
    await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
    expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeVisible();
    await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
    expect(screen.getByText('Popular')).toBeVisible();

    await pressButton('Play');
    await screen.findByRole('button', { name: 'Pause' });
    expect(await fetchPlaybackState()).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

    await pressButton('Pause');
    await screen.findByRole('button', { name: 'Play' });
    expect(await fetchPlaybackState()).toMatchObject({ isPlaying: false });

    await pressButton('Shuffle');
    await screen.findByRole('button', { name: 'Shuffle', selected: true });
    expect(await fetchPlaybackState()).toMatchObject({ shuffleEnabled: true });

    await pressButton('Play Lover Girl, 126,318,780 plays');
    await screen.findByRole('button', { name: 'Pause Lover Girl, 126,318,780 plays', selected: true });
    expect(await fetchPlaybackState()).toMatchObject({ activeTrackId: 'track_lover_girl', isPlaying: true });
  });
});
