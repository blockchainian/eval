import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren, ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fetchArtistProfile, fetchDiscover, fetchPlaybackState, searchCatalog } from '@/lib/api/client';
import ArtistProfile from '@/screens/artist-profile';
import SearchHome from '@/screens/search-home';
import SearchResults from '@/screens/search-results';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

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

function renderScreen(screenElement: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });

  function Providers({ children }: PropsWithChildren) {
    return (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  return render(screenElement, { wrapper: Providers });
}

describe('Music discovery', () => {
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
    const response = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(response.ok).toBe(true);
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

  describe('Search home', () => {
    it('renders the viewer and all three discovery sections', async () => {
      const feed = await fetchDiscover();
      await renderScreen(<SearchHome />);

      await screen.findByText(feed.searchPlaceholder);
      expect(screen.getByText(feed.viewer.initial)).toBeOnTheScreen();
      const cards = [...feed.startBrowsing, ...feed.discoverSomethingNew, ...feed.browseAll];
      for (const card of cards) {
        expect(screen.getByText(card.title)).toBeOnTheScreen();
      }
    });
  });

  describe('Search results', () => {
    it('shows the initial query, top artist, event, playlists and mixed results', async () => {
      const catalog = await searchCatalog('laufey');
      await renderScreen(<SearchResults initialQuery="laufey" />);

      await screen.findByText(catalog.topArtist!.subtitle);
      expect(screen.getByDisplayValue('laufey')).toBeOnTheScreen();
      expect(screen.getByText(catalog.upcomingEvent!.subtitle)).toBeOnTheScreen();
      expect(screen.getByText(catalog.featuring!.heading)).toBeOnTheScreen();
      expect(screen.getByText(catalog.featuring!.items[0].title)).toBeOnTheScreen();
      for (const result of catalog.results) {
        expect(screen.getByText(result.title)).toBeOnTheScreen();
      }
    });

    it('updates while typing and distinguishes no matches from a cleared query', async () => {
      await renderScreen(<SearchResults initialQuery="" />);
      await screen.findByText('Search for music');
      const input = screen.getByLabelText('Search');

      await fireEvent.changeText(input, 'falling behind');
      await screen.findByText('Falling Behind');

      await fireEvent.changeText(input, 'missing-title-xyz');
      await screen.findByText('No results');
      expect(screen.queryByText('Falling Behind')).toBeNull();

      await fireEvent.press(screen.getByLabelText('Clear'));
      await screen.findByText('Search for music');
      expect(input).toHaveDisplayValue('');
      expect(screen.queryByLabelText('Clear')).toBeNull();
    });

    it.each([
      ['Songs', 'Winter Wonderland'],
      ['Artists', 'Artist'],
      ['Albums', 'A Very Laufey Holiday'],
      ['Playlists', 'Laufey Radio'],
      ['Profiles', 'Laufey Listeners Club'],
    ])('filters by %s and restores mixed results on a second press', async (label, title) => {
      await renderScreen(<SearchResults initialQuery="laufey" />);
      await screen.findByText('Featuring Laufey');

      await fireEvent.press(screen.getByText(label));
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
        expect(screen.getByText(title)).toBeOnTheScreen();
      });
      expect(screen.getByRole('button', { name: label })).toBeSelected();

      await fireEvent.press(screen.getByText(label));
      await screen.findByText('Featuring Laufey');
      expect(screen.getByRole('button', { name: label })).not.toBeSelected();
    });

    it('reports an HTTP error separately from an empty response', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/missing`;
      await renderScreen(<SearchResults initialQuery="laufey" />);

      await screen.findByText('Unable to load search results.');
      expect(screen.queryByText('No results')).toBeNull();
    });
  });

  describe('Library across search and artist screens', () => {
    it('follows in results and unfollows on the artist profile', async () => {
      const results = <SearchResults initialQuery="laufey" />;
      const view = await renderScreen(results);
      const follow = await screen.findByLabelText('Follow');
      await fireEvent.press(follow);
      await screen.findByLabelText('Following');

      await view.rerender(<ArtistProfile slug="laufey" />);
      const unfollow = await screen.findByLabelText('Following');
      await fireEvent.press(unfollow);
      await screen.findByLabelText('Follow');

      await view.rerender(results);
      await screen.findByLabelText('Follow');
      const catalog = await searchCatalog('laufey');
      expect(catalog.topArtist?.isFollowing).toBe(false);
    });

    it('saves an event in results and removes it from the Events tab', async () => {
      const results = <SearchResults initialQuery="laufey" />;
      const view = await renderScreen(results);
      const saveEvent = await screen.findByLabelText('Save to Library: Laufey');
      await fireEvent.press(saveEvent);
      await screen.findByLabelText('Remove from Library: Laufey');

      await view.rerender(<ArtistProfile slug="laufey" />);
      const eventsTab = await screen.findByRole('tab', { name: 'Events' });
      await fireEvent.press(eventsTab);
      const removeEvent = await screen.findByLabelText('Remove from Library: Laufey');
      await fireEvent.press(removeEvent);
      await waitFor(() => {
        expect(screen.getAllByLabelText('Save to Library: Laufey')).toHaveLength(2);
      });

      await view.rerender(results);
      await screen.findByLabelText('Save to Library: Laufey');
      const catalog = await searchCatalog('laufey');
      expect(catalog.upcomingEvent?.isSaved).toBe(false);
    });
  });

  describe('Artist profile', () => {
    it('renders the artist and switches between live sections', async () => {
      const profile = await fetchArtistProfile('laufey');
      await renderScreen(<ArtistProfile slug={profile.slug} />);
      await screen.findByText(profile.monthlyListenersLabel);
      expect(screen.getByText(profile.name)).toBeOnTheScreen();
      expect(screen.getByText(profile.popularTracks[0].playCountDisplay)).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Clips'));
      expect(screen.getByText(profile.clips[0].title)).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Events'));
      expect(screen.getByText(profile.events[1].subtitle)).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Merch'));
      expect(screen.getByText(profile.merch[0].priceDisplay)).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Music'));
      for (const track of profile.popularTracks) {
        expect(screen.getByText(track.title)).toBeOnTheScreen();
      }
    });

    it('starts the first track and pauses without losing the active track', async () => {
      const profile = await fetchArtistProfile('laufey');
      const firstTrack = profile.popularTracks[0];
      await renderScreen(<ArtistProfile slug="laufey" />);
      const play = await screen.findByLabelText('Play');

      await fireEvent.press(play);
      const pause = await screen.findByLabelText('Pause');
      expect(screen.getByLabelText(firstTrack.title)).toBeSelected();
      const playing = await fetchPlaybackState();
      expect(playing).toMatchObject({ isPlaying: true, activeTrackId: firstTrack.id });

      await fireEvent.press(pause);
      await screen.findByLabelText('Play');
      expect(screen.getByLabelText(firstTrack.title)).not.toBeSelected();
      const paused = await fetchPlaybackState();
      expect(paused).toMatchObject({ isPlaying: false, activeTrackId: firstTrack.id });
    });

    it('toggles shuffle on the server and the control', async () => {
      await renderScreen(<ArtistProfile slug="laufey" />);
      const shuffle = await screen.findByLabelText('Shuffle');

      await fireEvent.press(shuffle);
      await waitFor(() => expect(screen.getByLabelText('Shuffle')).toBeChecked());
      const enabled = await fetchPlaybackState();
      expect(enabled.shuffleEnabled).toBe(true);

      await fireEvent.press(screen.getByLabelText('Shuffle'));
      await waitFor(() => expect(screen.getByLabelText('Shuffle')).not.toBeChecked());
      const disabled = await fetchPlaybackState();
      expect(disabled.shuffleEnabled).toBe(false);
    });

    it('selects a track directly and pauses it on a second press', async () => {
      const profile = await fetchArtistProfile('laufey');
      const track = profile.popularTracks[2];
      await renderScreen(<ArtistProfile slug="laufey" />);
      const trackRow = await screen.findByLabelText(track.title);

      await fireEvent.press(trackRow);
      await screen.findByLabelText('Pause');
      expect(screen.getByText(track.title)).toHaveStyle({ color: '#1ED860' });
      const playing = await fetchPlaybackState();
      expect(playing).toMatchObject({ isPlaying: true, activeTrackId: track.id });

      await fireEvent.press(screen.getByLabelText(track.title));
      await screen.findByLabelText('Play');
      expect(screen.getByText(track.title)).not.toHaveStyle({ color: '#1ED860' });
      const paused = await fetchPlaybackState();
      expect(paused.isPlaying).toBe(false);
    });
  });
});
