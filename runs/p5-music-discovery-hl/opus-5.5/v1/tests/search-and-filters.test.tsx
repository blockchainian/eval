import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { startMockApi, type MockApi, type TelemetryRequest } from './support/mock-api';
import { renderSearchApp, settleSearchApp } from './support/render-search-app';

const DEBOUNCED = { timeout: 3000 };

function resultIds(): string[] {
  return screen.queryAllByTestId(/^result-row-/).map((row) => String(row.props.testID).replace('result-row-', ''));
}

describe('Search, filters and edge states', () => {
  let api: MockApi;

  async function searchQueries(): Promise<string[]> {
    const { requests } = await api.getJson<{ requests: TelemetryRequest[] }>('/api/telemetry');
    return requests.filter((request) => request.path === '/api/search').map((request) => request.query);
  }

  beforeAll(async () => {
    api = await startMockApi();
  });

  afterAll(async () => {
    await api.stop();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(async () => {
    api.pointAppAtServer();
    await settleSearchApp();
  });

  describe('live query', () => {
    it('debounces typing into one search request and renders its results', async () => {
      await renderSearchApp('/search/results');

      expect(await screen.findByTestId('search-idle')).toHaveTextContent(/Play what you love/);
      expect(screen.queryByTestId('search-clear')).toBeNull();

      const input = screen.getByTestId('search-input');
      await fireEvent.changeText(input, 'l');
      await fireEvent.changeText(input, 'lov');
      await fireEvent.changeText(input, 'lover');

      await waitFor(() => expect(resultIds()).toContain('track_lover_girl'), DEBOUNCED);
      const queries = await searchQueries();
      expect(queries).toContain('q=lover');
      expect(queries).not.toContain('q=l');
      expect(queries).not.toContain('q=lov');
    });

    it('shows the no-results state for an unknown query and the idle state after clearing', async () => {
      await renderSearchApp('/search/results?q=laufey');
      await screen.findByTestId('top-artist-row');

      await fireEvent.changeText(screen.getByTestId('search-input'), 'zzzqqq');
      const noResults = await screen.findByTestId('search-no-results', {}, DEBOUNCED);
      expect(noResults).toHaveTextContent(/No results found for "zzzqqq"/);

      await fireEvent.press(screen.getByTestId('search-clear'));
      expect(screen.getByTestId('search-input')).toHaveDisplayValue('');
      expect(screen.queryByTestId('search-clear')).toBeNull();
      expect(await screen.findByTestId('search-idle', {}, DEBOUNCED)).toBeOnTheScreen();
    });
  });

  describe('filter chips', () => {
    const cases: { key: string; label: string; ids: string[]; topArtist: boolean }[] = [
      {
        key: 'songs',
        label: 'Songs',
        ids: ['track_from_the_start', 'track_lover_girl', 'track_santa_baby', 'track_winter_wonderland', 'track_falling_behind'],
        topArtist: false,
      },
      { key: 'artists', label: 'Artists', ids: [], topArtist: true },
      { key: 'albums', label: 'Albums', ids: ['album_very_laufey_holiday'], topArtist: false },
      {
        key: 'playlists',
        label: 'Playlists',
        ids: ['playlist_best_laufey_songs', 'pl_this_is_laufey', 'pl_laufey_radio', 'pl_pop_rising_2025'],
        topArtist: false,
      },
      { key: 'profiles', label: 'Profiles', ids: ['profile_laufey_club'], topArtist: false },
    ];

    it('filters results per chip and toggles the active chip back to all', async () => {
      await renderSearchApp('/search/results?q=laufey');
      await screen.findByTestId('top-artist-row');
      const allIds = resultIds();
      expect(allIds).toHaveLength(5);

      for (const { key, label, ids, topArtist } of cases) {
        const chip = screen.getByTestId(`filter-${key}`);
        expect(chip).toHaveTextContent(label);

        await fireEvent.press(chip);
        expect(screen.getByTestId(`filter-${key}`)).toBeSelected();
        await waitFor(() => expect(resultIds()).toEqual(ids), DEBOUNCED);
        expect(screen.queryByTestId('top-artist-row') !== null).toBe(topArtist);
        expect(screen.queryByTestId('event-row-event_laufey_msg_dec12')).toBeNull();
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
        for (const other of cases.filter((entry) => entry.key !== key)) {
          expect(screen.getByTestId(`filter-${other.key}`)).not.toBeSelected();
        }

        await fireEvent.press(screen.getByTestId(`filter-${key}`));
        expect(screen.getByTestId(`filter-${key}`)).not.toBeSelected();
        await waitFor(() => expect(resultIds()).toEqual(allIds), DEBOUNCED);
        expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      }

      const queries = await searchQueries();
      for (const { key } of cases) {
        expect(queries).toContain(`q=laufey&filter=${key}`);
      }
    });
  });

  describe('error handling', () => {
    it('shows the error state when the API is unreachable and recovers with Try again', async () => {
      await api.pointAppAtDeadPort();
      await renderSearchApp('/search/results?q=laufey');

      const error = await screen.findByTestId('search-error', {}, DEBOUNCED);
      expect(error).toHaveTextContent(/Something went wrong/);

      api.pointAppAtServer();
      await fireEvent.press(within(error).getByRole('button', { name: 'Try again' }));

      expect(await screen.findByTestId('top-artist-row', {}, DEBOUNCED)).toBeOnTheScreen();
      expect(screen.queryByTestId('search-error')).toBeNull();
    });
  });

  describe('navigation', () => {
    it('returns to the search home with Cancel', async () => {
      const app = await renderSearchApp('/search');
      await fireEvent.press(await screen.findByTestId('browse-tile-cat_music'));
      await screen.findByTestId('top-artist-row');

      await fireEvent.press(screen.getByTestId('search-cancel'));

      await waitFor(() => expect(app.getPathname()).toBe('/search'));
      expect(screen.getByTestId('search-entry')).toBeOnTheScreen();
    });
  });
});
