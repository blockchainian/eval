import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';
import { ArtistProfile } from '@/screens/artist-profile';
import { SearchHome } from '@/screens/search-home';
import { SearchResults } from '@/screens/search-results';

const apiUrl = 'http://127.0.0.1:4206';
const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

async function startApi() {
  const child = spawn(process.execPath, ['mock-api/server.ts'], {
    env: { ...process.env, MOCK_API_HOST: '127.0.0.1', MOCK_API_PORT: '4206' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(([code]) => {
        throw new Error(`Mock API exited with code ${code}`);
      }),
    ]);
    return child;
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function stopApi(child: ChildProcess) {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
}

async function renderScreen(element: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { gcTime: 0 },
    },
  });
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}

function SearchFlow() {
  const [route, setRoute] = useState<'home' | 'results' | 'artist'>('home');
  const [query, setQuery] = useState('');
  const [slug, setSlug] = useState('');

  if (route === 'artist') {
    return <ArtistProfile slug={slug} goBack={() => setRoute('results')} />;
  }
  if (route === 'results') {
    return (
      <SearchResults
        initialQuery={query}
        cancelSearch={() => setRoute('home')}
        openArtist={(artistSlug) => {
          setSlug(artistSlug);
          setRoute('artist');
        }}
      />
    );
  }
  return (
    <SearchHome openSearch={(tileQuery) => {
      setQuery(tileQuery ?? '');
      setRoute('results');
    }} />
  );
}

const noop = () => {};

describe('Music discovery', () => {
  let api: ChildProcess;
  const previousUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeAll(async () => {
    process.env.EXPO_PUBLIC_API_URL = apiUrl;
    api = await startApi();
  });

  beforeEach(async () => {
    const response = await fetch(`${apiUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
    jest.useFakeTimers();
  });

  afterEach(async () => {
    try {
      await cleanup();
    } finally {
      jest.useRealTimers();
    }
  });

  afterAll(async () => {
    if (api) {
      await stopApi(api);
    }
    if (previousUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previousUrl;
    }
  });

  describe('Discovery and search', () => {
    it('loads discovery, search results, and the artist from API-backed navigation', async () => {
      await renderScreen(<SearchFlow />);

      expect(await screen.findByText('What do you want to listen to?')).toBeOnTheScreen();
      expect(screen.getByText('#avoidant')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Music' }));

      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByDisplayValue('laufey')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Laufey' }));

      expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
      expect(screen.getByText('937,554,546')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
      expect(await screen.findByText('Browse all')).toBeOnTheScreen();
    });

    it('searches live, re-queries all five filters, and returns to all', async () => {
      await renderScreen(<SearchResults initialQuery="" openArtist={noop} cancelSearch={noop} />);

      const input = screen.getByLabelText('Search');
      expect(input.props.autoFocus).toBe(true);
      expect(await screen.findByText('Search for songs, artists, and more.')).toBeOnTheScreen();
      await fireEvent.changeText(input, 'laufey');
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();

      const filters = [
        ['Songs', 'Winter Wonderland'],
        ['Artists', 'Artist'],
        ['Albums', 'A Very Laufey Holiday'],
        ['Playlists', 'Best Laufey songs'],
        ['Profiles', 'Laufey Listeners Club'],
      ];
      for (const [label, expectedResult] of filters) {
        await fireEvent.press(screen.getByRole('button', { name: label }));
        expect(await screen.findByText(expectedResult)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: label, selected: true })).toBeOnTheScreen();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Profiles' }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Profiles', selected: false })).toBeOnTheScreen();
    });

    it('distinguishes initial loading, no matches, and a cleared query', async () => {
      await renderScreen(<SearchResults initialQuery="zzzz-no-matches" openArtist={noop} cancelSearch={noop} />);

      expect(screen.getByLabelText('Search').props.autoFocus).toBe(false);
      expect(await screen.findByText('No results found.')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      expect(await screen.findByText('Search for songs, artists, and more.')).toBeOnTheScreen();
      expect(screen.getByLabelText('Search')).toHaveDisplayValue('');
    });

    it('shows a search failure and retries against the server when it returns', async () => {
      jest.useRealTimers();
      await stopApi(api);
      try {
        await renderScreen(<SearchResults initialQuery="laufey" openArtist={noop} cancelSearch={noop} />);
        expect(await screen.findByText('Unable to load search results.')).toBeOnTheScreen();
        expect(screen.queryByText('No results found.')).toBeNull();
      } finally {
        await act(async () => {
          api = await startApi();
        });
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
    });
  });

  describe('Artist and library', () => {
    it('keeps follow and saved tracks in sync across results and the artist', async () => {
      await renderScreen(<SearchFlow />);
      await fireEvent.press(await screen.findByRole('button', { name: 'Music' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
      expect(await screen.findByRole('button', { name: 'Following' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Save to Library, From The Start' }));
      expect(await screen.findByRole('button', { name: 'Remove from Library, From The Start' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Laufey' }));

      expect(await screen.findByRole('button', { name: 'Following' })).toBeOnTheScreen();
      await act(async () => {
        const artist = await fetchArtistProfile('laufey');
        expect(artist.isFollowing).toBe(true);
        expect(artist.popularTracks[0].isSaved).toBe(true);
      });
      expect(screen.getByLabelText('Saved')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Remove from Library, From The Start' })).toBeOnTheScreen();
    });

    it('switches live sections and saves an event', async () => {
      await renderScreen(<ArtistProfile slug="laufey" goBack={noop} />);
      expect(await screen.findByText('Popular')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      const eventName = 'Madison Square Garden, New York';
      await fireEvent.press(screen.getByRole('button', { name: `Save to Library, ${eventName}` }));
      expect(await screen.findByRole('button', { name: `Remove from Library, ${eventName}` })).toBeOnTheScreen();
      await act(async () => {
        const artist = await fetchArtistProfile('laufey');
        expect(artist.events[0].isSaved).toBe(true);
      });
      await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByText('Popular')).toBeOnTheScreen();
    });

    it('plays the first track, pauses, enables shuffle, and switches the active track', async () => {
      await renderScreen(<ArtistProfile slug="laufey" goBack={noop} />);
      await fireEvent.press(await screen.findByRole('button', { name: 'Play' }));
      expect(await screen.findByRole('button', { name: 'Pause' })).toBeOnTheScreen();
      await act(async () => {
        const started = await fetchPlaybackState();
        expect(started).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });
      });

      await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
      expect(await screen.findByRole('button', { name: 'Play' })).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: true })).toBeOnTheScreen();
      await act(async () => {
        const paused = await fetchPlaybackState();
        expect(paused).toMatchObject({ isPlaying: false, shuffleEnabled: true });
      });

      await fireEvent.press(screen.getByRole('button', { name: 'Winter Wonderland' }));
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Winter Wonderland', selected: true })).toBeOnTheScreen();
      });
      await act(async () => {
        const switched = await fetchPlaybackState();
        expect(switched).toMatchObject({ activeTrackId: 'track_winter_wonderland', isPlaying: true, shuffleEnabled: true });
      });
    });
  });
});
