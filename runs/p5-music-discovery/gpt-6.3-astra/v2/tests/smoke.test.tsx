import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SearchDiscoverScreen from '@/app/(tabs)/search/index';
import SearchResultsScreen from '@/app/(tabs)/search/results';
import ArtistProfileScreen from '@/app/(tabs)/search/artist/[slug]';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

// Expo Router's Reanimated test preset omits the native motion preference.
jest.requireMock('react-native-reanimated').useReducedMotion = () => true;

const baseUrl = 'http://127.0.0.1:4201';
const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

let apiProcess: ChildProcess;
const previousUrl = process.env.EXPO_PUBLIC_API_URL;

async function stopServer() {
  if (apiProcess.exitCode === null && !apiProcess.signalCode) {
    await new Promise<void>((resolve) => {
      apiProcess.once('exit', () => resolve());
      apiProcess.kill('SIGTERM');
    });
  }
}

async function startServer() {
  const serverScript = path.resolve(__dirname, '../mock-api/server.ts');
  apiProcess = spawn(process.execPath, [serverScript], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: '4201' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });

  await new Promise<void>((resolve, reject) => {
    apiProcess.once('error', reject);
    apiProcess.once('exit', () => reject(new Error('API exited before startup')));
    apiProcess.stdout!.once('data', () => resolve());
  });
}

beforeAll(async () => {
  process.env.EXPO_PUBLIC_API_URL = baseUrl;
  await startServer();
});

beforeEach(async () => {
  const reset = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  expect(reset.ok).toBe(true);
});

afterAll(async () => {
  await stopServer();
  if (previousUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = previousUrl;
  }
});

async function openRoute(initialUrl: string) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { gcTime: 0 },
    },
  });

  await renderRouter({
    'search/index': SearchDiscoverScreen,
    'search/results': SearchResultsScreen,
    'search/artist/[slug]': ArtistProfileScreen,
  }, {
    initialUrl,
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </SafeAreaProvider>
    ),
  });
}

async function pressLabel(label: string) {
  const control = await screen.findByLabelText(label);
  await fireEvent.press(control);
}

describe('Search', () => {
  it('opens a live query from a discovery card', async () => {
    await openRoute('/search');
    await screen.findByText('What do you want to listen to?');
    expect(screen.getByText('Music')).toBeTruthy();
    expect(screen.getByText('2025 in Music')).toBeTruthy();

    await fireEvent.press(screen.getByText('#avoidant'));
    await screen.findByDisplayValue('falling behind');
    await screen.findByText('Falling Behind');
  });

  it('updates results as the query changes and clears the field', async () => {
    await openRoute('/search/results');
    await screen.findByText('Search for music');
    const input = screen.getByLabelText('Search');

    await fireEvent.changeText(input, 'no-such-title');
    await screen.findByText('No results');

    await fireEvent.changeText(input, 'laufey');
    await screen.findByText('This Is Laufey');
    expect(screen.getByText('From The Start')).toBeTruthy();

    await pressLabel('Clear');
    await screen.findByText('Search for music');
    expect(screen.queryByText('From The Start')).toBeNull();
  });

  it.each([
    ['Songs', 'Winter Wonderland', 'Artist'],
    ['Artists', 'Artist', 'From The Start'],
    ['Albums', 'A Very Laufey Holiday', 'Artist'],
    ['Playlists', 'Best Laufey songs', 'From The Start'],
    ['Profiles', 'Laufey Listeners Club', 'Artist'],
  ])('filters by %s and restores mixed results', async (filter, included, excluded) => {
    await openRoute('/search/results?q=laufey');
    await screen.findByText('This Is Laufey');

    await pressLabel(filter);
    await waitFor(() => expect(screen.queryByText(excluded)).toBeNull());
    await screen.findByText(included);

    await pressLabel(filter);
    await screen.findByText(excluded);
    expect(screen.getByText('This Is Laufey')).toBeTruthy();
  });
});

describe('Artist profile', () => {
  it('keeps follows and saved events in sync in both directions', async () => {
    await openRoute('/search/results?q=laufey');
    await pressLabel('Follow');
    await screen.findByLabelText('Following');
    await pressLabel('Save Laufey');
    await screen.findByLabelText('Remove Laufey');

    await pressLabel('Laufey');
    await screen.findByText('36.2M monthly listeners');
    await pressLabel('Following');
    await screen.findByLabelText('Follow');
    await pressLabel('Events');
    await pressLabel('Remove Laufey');
    await waitFor(async () => {
      const artist = await fetchArtistProfile('laufey');
      expect(artist.isFollowing).toBe(false);
      expect(artist.events[0].isSaved).toBe(false);
    });

    await pressLabel('Back');
    await screen.findByText('This Is Laufey');
    await screen.findByLabelText('Follow');
    await screen.findByLabelText('Save Laufey');
  });

  it('renders each live section', async () => {
    await openRoute('/search/artist/laufey');
    await screen.findByText('937,554,546');

    await pressLabel('Clips');
    await screen.findByText('Behind the Scenes at Studio');
    await pressLabel('Events');
    await screen.findByText(/Royal Albert Hall/);
    await pressLabel('Merch');
    await screen.findByText('A Very Laufey Holiday Vinyl');
    await pressLabel('Music');
    await screen.findByText('From The Start');
  });

  it('plays the first track, pauses, shuffles and toggles another track', async () => {
    await openRoute('/search/artist/laufey');
    await pressLabel('Play');
    await screen.findByLabelText('Pause');
    const first = await fetchPlaybackState();
    expect(first).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

    await pressLabel('Pause');
    await screen.findByLabelText('Play');
    const paused = await fetchPlaybackState();
    expect(paused.isPlaying).toBe(false);

    await pressLabel('Shuffle');
    await screen.findByRole('button', { name: 'Shuffle', selected: true });
    const shuffled = await fetchPlaybackState();
    expect(shuffled.shuffleEnabled).toBe(true);

    await pressLabel('Winter Wonderland');
    await screen.findByLabelText('Pause');
    const second = await fetchPlaybackState();
    expect(second).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true });

    await pressLabel('Winter Wonderland');
    await screen.findByLabelText('Play');
    const stopped = await fetchPlaybackState();
    expect(stopped.isPlaying).toBe(false);
  });
});

describe('Search failures', () => {
  it('shows an error instead of empty results when the API is offline', async () => {
    await stopServer();
    try {
      await openRoute('/search/results?q=laufey');
      await screen.findByText('Unable to load search results.');
      expect(screen.queryByText('No results')).toBeNull();
    } finally {
      await startServer();
    }
  });
});
