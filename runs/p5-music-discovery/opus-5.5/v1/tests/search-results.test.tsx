import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import type { SearchResponse } from '@/types/music';
import { setupMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

const api = setupMockApi();

interface TelemetryResponse {
  requests: { method: string; path: string; query: string }[];
}

async function fetchSearchQueries(): Promise<string[]> {
  const telemetry = await api.request<TelemetryResponse>('/api/telemetry');
  return telemetry.requests
    .filter((request) => request.path === '/api/search')
    .map((request) => request.query);
}

async function renderResults(query: string): Promise<void> {
  await renderApp(`/search/results?q=${encodeURIComponent(query)}`);
}

describe('Search Results', () => {
  describe('initial render', () => {
    it('binds the top artist, event, featuring carousel and mixed results from the API', async () => {
      const expected = await api.request<SearchResponse>('/api/search?q=laufey');
      await renderResults('laufey');

      await waitFor(() =>
        expect(screen.getByRole('header', { name: expected.featuring!.heading })).toBeTruthy(),
      );

      const artist = expected.topArtist!;
      expect(screen.getByRole('button', { name: `${artist.name}, verified, ${artist.subtitle}` })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Follow' })).toBeTruthy();

      const event = expected.upcomingEvent!;
      expect(screen.getByText(event.subtitle)).toBeTruthy();
      expect(screen.getByText(event.monthShort)).toBeTruthy();
      expect(screen.getByText(event.dayOfMonth)).toBeTruthy();

      for (const item of expected.featuring!.items) {
        expect(screen.getByText(item.title)).toBeTruthy();
      }

      for (const item of expected.results) {
        expect(screen.getByLabelText(`${item.title}, ${item.subtitle}`)).toBeTruthy();
        expect(screen.getByRole('button', { name: `Save ${item.title} to Library` })).toBeTruthy();
        const overflow = screen.queryByRole('button', { name: `More options for ${item.title}` });
        expect(overflow !== null).toBe(item.hasOverflowMenu);
      }

      for (const filter of expected.filters) {
        expect(screen.getByRole('button', { name: filter.label })).toBeTruthy();
      }

      expect(screen.getByLabelText('Search query').props.autoFocus).toBe(false);
    });

    it('shows a loader instead of an empty state while the first request is in flight', async () => {
      await renderResults('laufey');

      expect(screen.queryByText(/No results found/)).toBeNull();
      await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());
      expect(screen.queryByText(/No results found/)).toBeNull();
    });
  });

  describe('live search', () => {
    it('re-queries as the user types, clears with the x button and cancels back to Search', async () => {
      await renderResults('laufey');
      await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());

      await fireEvent.changeText(screen.getByLabelText('Search query'), 'falling behind');

      await waitFor(() => {
        expect(screen.getByLabelText('Falling Behind, Song • Laufey')).toBeTruthy();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      });
      expect(await fetchSearchQueries()).toContain('q=falling+behind');

      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));

      expect(screen.getByLabelText('Search query').props.value).toBe('');
      await waitFor(() => expect(screen.getByText('Play what you love')).toBeTruthy());

      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen).toHavePathname('/search');
    });

    it('renders a no-results state for unmatched queries', async () => {
      await renderResults('zzzz');

      await waitFor(() =>
        expect(screen.getByText('No results found for “zzzz”')).toBeTruthy(),
      );
    });
  });

  describe('filter chips', () => {
    const cases = [
      { label: 'Songs', key: 'songs', present: 'Winter Wonderland, Song • Laufey', absent: 'A Very Laufey Holiday, Album • Laufey' },
      { label: 'Artists', key: 'artists', present: 'Laufey, verified, Artist', absent: 'From The Start, Song • Laufey' },
      { label: 'Albums', key: 'albums', present: 'A Very Laufey Holiday, Album • Laufey', absent: 'From The Start, Song • Laufey' },
      { label: 'Playlists', key: 'playlists', present: 'This Is Laufey, Playlist', absent: 'From The Start, Song • Laufey' },
      { label: 'Profiles', key: 'profiles', present: 'Laufey Listeners Club, Profile', absent: 'From The Start, Song • Laufey' },
    ];

    it('applies each filter against the API and resets to all when the active chip is tapped', async () => {
      await renderResults('laufey');
      await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());

      for (const { label, key, present, absent } of cases) {
        await fireEvent.press(screen.getByRole('button', { name: label }));

        await waitFor(() => {
          expect(screen.getByLabelText(present)).toBeTruthy();
          expect(screen.queryByLabelText(absent)).toBeNull();
        });
        expect(screen.getByRole('button', { name: label, selected: true })).toBeTruthy();
        expect(await fetchSearchQueries()).toContain(`q=laufey&filter=${key}`);
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Profiles' }));

      await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());
      for (const { label } of cases) {
        expect(screen.getByRole('button', { name: label, selected: false })).toBeTruthy();
      }
    });
  });

  describe('error handling', () => {
    it('shows an error with retry when the search request fails, then recovers', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      await renderResults('laufey');

      await waitFor(() => expect(screen.getByText('Something went wrong')).toBeTruthy());
      expect(screen.queryByText(/No results found/)).toBeNull();

      process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

      await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());
    });
  });
});
