import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SearchHome from '@/screens/search-home';
import SearchResults from '@/screens/search-results';
import ArtistProfile from '@/screens/artist-profile';
import { fetchArtistProfile, fetchDiscover, fetchPlaybackState, searchCatalog } from '@/lib/api/client';
import type { ReactElement } from 'react';

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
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

describe('Music Discovery', () => {
  let apiProcess: ChildProcess | null = null;
  let baseUrl: string;
  let queryClient: QueryClient;
  const previousApiUrl = process.env.EXPO_PUBLIC_API_URL;
  const noop = () => undefined;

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
    const reset = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    expect(reset.ok).toBe(true);
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  });

  afterEach(() => queryClient.clear());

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

  function show(element: ReactElement) {
    return render(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <QueryClientProvider client={queryClient}>
          {element}
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
  }

  describe('Search Home', () => {
    it('shows the live viewer and all discovery sections and passes card queries to navigation', async () => {
      const data = await fetchDiscover();
      const selections: (string | undefined)[] = [];
      await show(<SearchHome onSearch={(query) => selections.push(query)} />);

      await fireEvent.press(await screen.findByRole('button', { name: data.searchPlaceholder }));
      expect(screen.getByLabelText(data.viewer.displayName)).toBeTruthy();
      for (const card of [data.startBrowsing[0], data.discoverSomethingNew[0], data.browseAll[0]]) {
        await fireEvent.press(screen.getByRole('button', { name: card.title }));
      }
      expect(selections).toEqual([undefined, data.startBrowsing[0].query, data.discoverSomethingNew[0].query, data.browseAll[0].query]);
    });
  });

  describe('Search Results', () => {
    it('renders mixed results, queries each filter, and handles editing, no matches and clearing', async () => {
      const data = await searchCatalog('laufey');
      await show(<SearchResults initialQuery="laufey" onCancel={noop} onArtist={noop} />);

      expect(await screen.findByText(data.featuring!.heading)).toBeTruthy();
      expect(screen.getByText(data.upcomingEvent!.subtitle)).toBeTruthy();
      expect(screen.getByText(data.results[0].title)).toBeTruthy();

      for (const filter of data.filters) {
        const response = await searchCatalog('laufey', filter.key);
        await fireEvent.press(screen.getByRole('button', { name: filter.label }));
        expect(screen.getByRole('button', { name: filter.label, selected: true })).toBeTruthy();
        expect(await screen.findByText(response.topArtist?.name ?? response.results[0].title)).toBeTruthy();
      }
      await fireEvent.press(screen.getByRole('button', { name: data.filters.at(-1)!.label }));
      expect(await screen.findByText(data.featuring!.heading)).toBeTruthy();

      await fireEvent.changeText(screen.getByLabelText('Search query'), 'unlikely music title');
      expect(await screen.findByText('No results found.')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      expect(await screen.findByText('Search for music, artists, and more.')).toBeTruthy();
    });

    it('shows a failed request and retries against the local server', async () => {
      process.env.EXPO_PUBLIC_API_URL = `${baseUrl}/unknown`;
      await show(<SearchResults initialQuery="laufey" onCancel={noop} onArtist={noop} />);
      expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load search results.');

      process.env.EXPO_PUBLIC_API_URL = baseUrl;
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('button', { name: 'Follow' })).toBeTruthy();
    });
  });

  describe('Artist Profile', () => {
    it('shares follow and saved events with search and renders all artist tabs', async () => {
      const artist = await fetchArtistProfile('laufey');
      const event = artist.events[0];
      const route = await show(<SearchResults initialQuery={artist.slug} onCancel={noop} onArtist={noop} />);

      await fireEvent.press(await screen.findByRole('button', { name: 'Follow' }));
      await fireEvent.press(await screen.findByRole('button', { name: `Save ${event.title} event to Library` }));
      await screen.findByRole('button', { name: `Remove ${event.title} event from Library` });
      await route.unmount();
      await show(<ArtistProfile slug={artist.slug} onBack={noop} />);

      expect(await screen.findByText(artist.monthlyListenersLabel)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Following' })).toBeTruthy();
      expect(screen.getByText(artist.popularTracks[0].title)).toBeTruthy();
      for (const [tab, content] of [['Clips', artist.clips[0].title], ['Events', event.subtitle], ['Merch', artist.merch[0].title]]) {
        await fireEvent.press(screen.getByRole('tab', { name: tab }));
        expect(screen.getByRole('tab', { name: tab, selected: true })).toBeTruthy();
        expect(screen.getByText(content)).toBeTruthy();
        if (tab === 'Events') {
          const remove = screen.getByRole('button', { name: `Remove ${event.title} event from Library` });
          await fireEvent.press(remove);
          await waitFor(() => expect(screen.queryByRole('button', { name: `Remove ${event.title} event from Library` })).toBeNull());
          expect((await searchCatalog(artist.slug)).upcomingEvent?.isSaved).toBe(false);
        }
      }
      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByRole('header', { name: 'Popular' })).toBeTruthy();
    });

    it('starts the first track, pauses, toggles shuffle and selects a different track', async () => {
      const artist = await fetchArtistProfile('laufey');
      await show(<ArtistProfile slug={artist.slug} onBack={noop} />);

      await fireEvent.press(await screen.findByRole('button', { name: 'Play' }));
      await screen.findByRole('button', { name: 'Pause', disabled: false });
      expect(await fetchPlaybackState()).toMatchObject({ activeTrackId: artist.popularTracks[0].id, isPlaying: true });
      await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
      await screen.findByRole('button', { name: 'Play', disabled: false });
      expect((await fetchPlaybackState()).isPlaying).toBe(false);

      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      await screen.findByRole('button', { name: 'Shuffle', selected: true, disabled: false });
      const second = artist.popularTracks[1];
      const track = screen.getByRole('button', { name: new RegExp(`^${second.title},`) });
      await fireEvent.press(track);
      await screen.findByRole('button', { name: new RegExp(`^${second.title},`), selected: true });
      expect(await fetchPlaybackState()).toEqual({ activeTrackId: second.id, isPlaying: true, shuffleEnabled: true });
    });
  });
});
