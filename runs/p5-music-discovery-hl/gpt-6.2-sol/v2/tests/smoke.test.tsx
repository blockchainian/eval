import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ArtistProfile from '@/screens/artist-profile';
import SearchHome from '@/screens/search-home';
import SearchResults from '@/screens/search-results';
import { fetchPlaybackState } from '@/lib/api/client';

const apiUrl = 'http://127.0.0.1:4206';
const metrics = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};
const noop = () => {};

describe('Music discovery', () => {
  let api: ChildProcess | undefined;
  let queryClient: QueryClient;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;

  async function startApi() {
    const server = spawn(process.execPath, ['mock-api/server.ts'], {
      env: { ...process.env, MOCK_API_PORT: '4206', MOCK_API_HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    api = server;
    await Promise.race([
      once(server.stdout!, 'data'),
      once(server, 'exit').then(([code]) => { throw new Error(`Mock API exited with code ${code}`); }),
    ]);
  }

  async function stopApi() {
    if (api && api.exitCode === null && api.signalCode === null) {
      const exited = once(api, 'exit');
      api.kill('SIGTERM');
      await exited;
    }
    api = undefined;
  }

  function withProviders(content: React.ReactElement) {
    return (
      <SafeAreaProvider initialMetrics={metrics}>
        <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  beforeAll(async () => {
    process.env.EXPO_PUBLIC_API_URL = apiUrl;
    await startApi();
  });

  beforeEach(async () => {
    const response = await fetch(`${apiUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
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

  describe('Search home', () => {
    it('loads discovery sections and passes the selected tile query to the route', async () => {
      let selectedQuery: string | undefined;
      await render(withProviders(<SearchHome openSearch={(query) => { selectedQuery = query; }} />));
      expect(await screen.findByText('What do you want to listen to?')).toBeTruthy();
      expect(screen.getByText('Browse all')).toBeTruthy();
      expect(screen.getByText('Music for you')).toBeTruthy();

      await fireEvent.press(screen.getByText('#avoidant'));
      expect(selectedQuery).toBe('falling behind');
    });
  });

  describe('Search results', () => {
    it('queries the catalog when typing and distinguishes empty and unmatched queries', async () => {
      await render(withProviders(<SearchResults initialQuery="" cancel={noop} openArtist={noop} />));
      expect(await screen.findByText('Search for something to listen to.')).toBeTruthy();

      const input = screen.getByLabelText('Search music');
      await fireEvent.changeText(input, 'falling behind');
      expect(await screen.findByText('Falling Behind')).toBeTruthy();

      await fireEvent.changeText(input, 'zzzz-no-match');
      expect(await screen.findByText('No results found.')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      expect(await screen.findByText('Search for something to listen to.')).toBeTruthy();
    });

    it.each([
      ['Songs', 'Winter Wonderland'],
      ['Artists', 'Artist'],
      ['Albums', 'A Very Laufey Holiday'],
      ['Playlists', 'Best Laufey songs'],
      ['Profiles', 'Laufey Listeners Club'],
    ])('requests the %s filter and clears it when tapped again', async (filter, result) => {
      await render(withProviders(<SearchResults initialQuery="laufey" cancel={noop} openArtist={noop} />));
      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: filter }));
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
        expect(screen.getByText(result)).toBeTruthy();
      });

      await fireEvent.press(screen.getByRole('button', { name: filter, selected: true }));
      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
    });

    it('shows a real connection error and retries after the API returns', async () => {
      await stopApi();
      try {
        await render(withProviders(<SearchResults initialQuery="laufey" cancel={noop} openArtist={noop} />));
        expect(await screen.findByText('Unable to load search results.')).toBeTruthy();
      } finally {
        await act(startApi);
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
    });
  });

  describe('Artist profile', () => {
    it('reads follow and saved state across screens and updates it on the way back', async () => {
      let selectedSlug = '';
      const results = <SearchResults initialQuery="laufey" cancel={noop} openArtist={(slug) => { selectedSlug = slug; }} />;
      const rendered = await render(withProviders(results));

      await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Save From The Start to Library' }));
      expect(await screen.findByRole('button', { name: 'Following' })).toBeTruthy();
      expect(await screen.findByRole('button', { name: 'Remove From The Start from Library' })).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Save Madison Square Garden, New York to Library' }));
      await screen.findByRole('button', { name: 'Remove Madison Square Garden, New York from Library' });

      await fireEvent.press(screen.getByRole('button', { name: 'Open Laufey artist profile' }));
      expect(selectedSlug).toBe('laufey');
      await rendered.rerender(withProviders(<ArtistProfile slug={selectedSlug} goBack={noop} />));
      expect(await screen.findByText('36.2M monthly listeners')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByLabelText('Saved to Library')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Remove Madison Square Garden, New York from Library' }));
      await screen.findByRole('button', { name: 'Save Madison Square Garden, New York to Library' });
      await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
      await screen.findByRole('button', { name: 'Follow' });

      await rendered.rerender(withProviders(results));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Save Madison Square Garden, New York to Library' })).toBeTruthy();
    });

    it('switches between categories from the artist API', async () => {
      await render(withProviders(<ArtistProfile slug="laufey" goBack={noop} />));
      expect(await screen.findByText('Popular')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      expect(screen.getByText('Event • Royal Albert Hall, London')).toBeTruthy();
      await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('$34.00')).toBeTruthy();
      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByText('Popular')).toBeTruthy();
    });

    it('starts the lead track, pauses, shuffles, and selects another track', async () => {
      await render(withProviders(<ArtistProfile slug="laufey" goBack={noop} />));

      await fireEvent.press(await screen.findByRole('button', { name: 'Play' }));
      await screen.findByRole('button', { name: 'Pause From The Start', selected: true, disabled: false });
      const playing = await fetchPlaybackState();
      expect(playing).toMatchObject({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
      await screen.findByRole('button', { name: 'Play From The Start', selected: true, disabled: false });
      const paused = await fetchPlaybackState();
      expect(paused.isPlaying).toBe(false);

      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      await screen.findByRole('button', { name: 'Shuffle', selected: true, disabled: false });
      await fireEvent.press(screen.getByRole('button', { name: 'Play Winter Wonderland' }));
      await screen.findByRole('button', { name: 'Pause Winter Wonderland', selected: true, disabled: false });
      const changedTrack = await fetchPlaybackState();
      expect(changedTrack).toEqual({ activeTrackId: 'track_winter_wonderland', isPlaying: true, shuffleEnabled: true });
    });
  });
});
