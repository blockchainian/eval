import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SearchHome from '@/app/(tabs)/search/index';
import SearchResults from '@/app/(tabs)/search/results';
import Artist from '@/app/(tabs)/search/artist/[slug]';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';

const port = process.env.MOCK_API_PORT ?? '4205';
const apiUrl = `http://127.0.0.1:${port}`;
const previousUrl = process.env.EXPO_PUBLIC_API_URL;
let server: ChildProcess | undefined;

beforeAll(async () => {
  process.env.EXPO_PUBLIC_API_URL = apiUrl;
  const health = await fetch(`${apiUrl}/api/health`).catch(() => null);
  if (!health?.ok) {
    server = spawn(process.execPath, ['mock-api/server.ts'], {
      env: { ...process.env, MOCK_API_PORT: port, MOCK_API_HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await once(server.stdout!, 'data');
  }
});

beforeEach(async () => {
  const reset = await fetch(`${apiUrl}/api/reset`, { method: 'POST' });
  expect(reset.ok).toBe(true);
});

afterAll(async () => {
  if (previousUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = previousUrl;
  }

  if (server && server.exitCode === null) {
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
  }
});

async function openSearch(initialUrl: string) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { gcTime: 0 },
    },
  });

  await renderRouter({
    'search/index': SearchHome,
    'search/results': SearchResults,
    'search/artist/[slug]': Artist,
  }, {
    initialUrl,
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 393, height: 852 },
        insets: { top: 59, left: 0, right: 0, bottom: 34 },
      }}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </SafeAreaProvider>
    ),
  });

  // Router installs fake timers, but the local HTTP server runs in real time.
  jest.useRealTimers();
}

async function pressLabel(label: string) {
  const control = await screen.findByLabelText(label);
  await fireEvent.press(control);
}

describe('Search', () => {
  it('loads the discover feed and opens a card query', async () => {
    await openSearch('/search');
    await screen.findByText('What do you want to listen to?');
    const card = await screen.findByText('#avoidant');
    await fireEvent.press(card);

    await screen.findByDisplayValue('falling behind');
    expect(screen.getByLabelText('Search')).toHaveProp('autoFocus', false);
    await screen.findByText('Falling Behind');
  });

  it('searches on edit and distinguishes no matches from an empty query', async () => {
    await openSearch('/search/results');
    await screen.findByText('Search for music');
    const input = screen.getByLabelText('Search');
    expect(input).toHaveProp('autoFocus', true);
    await fireEvent.changeText(input, 'lover girl');
    await screen.findByText('Lover Girl');

    await fireEvent.changeText(input, 'nothing matches this');
    await screen.findByText('No results found');
    expect(screen.queryByText('Lover Girl')).toBeNull();

    await pressLabel('Clear search');
    await screen.findByText('Search for music');
    expect(input).toHaveDisplayValue('');
  });

  it('filters the live results and restores all on the second tap', async () => {
    await openSearch('/search/results?q=laufey');
    await screen.findByText('Featuring Laufey');
    const filters = [
      ['Songs', 'Winter Wonderland'],
      ['Artists', 'Artist'],
      ['Albums', 'A Very Laufey Holiday'],
      ['Playlists', 'Best Laufey songs'],
      ['Profiles', 'Laufey Listeners Club'],
    ];

    for (const [filter, expected] of filters) {
      const chip = await screen.findByText(filter);
      await fireEvent.press(chip);
      await screen.findByText(expected);
      expect(screen.getByRole('button', { name: filter, selected: true })).toBeOnTheScreen();
      expect(screen.queryByText('Featuring Laufey')).toBeNull();
    }

    await fireEvent.press(screen.getByText('Profiles'));
    await screen.findByText('Featuring Laufey');
    expect(screen.queryByText('Laufey Listeners Club')).toBeNull();
  });

  it('recovers after the server rejects an oversized request line', async () => {
    await openSearch('/search/results?q=laufey');
    await screen.findByText('Featuring Laufey');
    const input = screen.getByLabelText('Search');
    await fireEvent.changeText(input, 'x'.repeat(20000));
    await screen.findByText('Try again');

    await fireEvent.changeText(input, 'falling behind');
    await screen.findByText('Falling Behind');
  });
});

describe('Library and following', () => {
  it('shows the saved search event on the Events tab', async () => {
    await openSearch('/search/results?q=laufey');
    await pressLabel('Save Laufey to Library');
    await screen.findByLabelText('Remove Laufey from Library');
    await pressLabel('Laufey');

    await pressLabel('Events');
    await screen.findByLabelText('Remove Laufey from Library');
    await screen.findByLabelText('Save Laufey to Library');
    const artist = await fetchArtistProfile('laufey');
    expect(artist.events.map(event => event.isSaved)).toEqual([true, false]);
  });

  it('shares changes between the search list and artist profile', async () => {
    await openSearch('/search/results?q=laufey');
    await pressLabel('Follow');
    await screen.findByText('Following');
    await pressLabel('Save From The Start to Library');
    await screen.findByLabelText('Remove From The Start from Library');

    await pressLabel('Laufey');
    await screen.findByText('36.2M monthly listeners');
    await screen.findByText('Following');
    await screen.findByRole('button', { name: 'More options for From The Start', selected: true });
    const artist = await fetchArtistProfile('laufey');
    expect(artist.isFollowing).toBe(true);
    expect(artist.popularTracks[0].isSaved).toBe(true);

    await pressLabel('Following');
    await screen.findByText('Follow');
    await pressLabel('Back');
    await screen.findByText('Featuring Laufey');
    await screen.findByText('Follow');
    await pressLabel('Remove From The Start from Library');
    await screen.findByLabelText('Save From The Start to Library');
  });
});

describe('Artist profile', () => {
  it('switches sections and restores the popular tracks', async () => {
    await openSearch('/search/artist/laufey');
    await screen.findByText('937,554,546');

    await fireEvent.press(screen.getByText('Clips'));
    await screen.findByText('Behind the Scenes at Studio');
    expect(screen.queryByText('937,554,546')).toBeNull();

    await fireEvent.press(screen.getByText('Events'));
    await screen.findByText(/Royal Albert Hall/);

    await fireEvent.press(screen.getByText('Merch'));
    await screen.findByText('A Very Laufey Holiday Vinyl');

    await fireEvent.press(screen.getByText('Music'));
    await screen.findByText('937,554,546');
  });

  it('starts track one, pauses, shuffles, and toggles a different track', async () => {
    await openSearch('/search/artist/laufey');
    await pressLabel('Play');
    await screen.findByLabelText('Pause');
    const started = await fetchPlaybackState();
    expect(started).toEqual({
      activeTrackId: 'track_from_the_start',
      isPlaying: true,
      shuffleEnabled: false,
    });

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
    await waitFor(() => {
      expect(screen.getByText('Winter Wonderland')).toHaveStyle({ color: '#1ED860' });
    });
    const playing = await fetchPlaybackState();
    expect(playing).toEqual({
      activeTrackId: 'track_winter_wonderland',
      isPlaying: true,
      shuffleEnabled: true,
    });

    await pressLabel('Winter Wonderland');
    await screen.findByLabelText('Play');
    const stopped = await fetchPlaybackState();
    expect(stopped).toEqual({ ...playing, isPlaying: false });
  });
});
