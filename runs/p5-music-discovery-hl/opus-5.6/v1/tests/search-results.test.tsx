import {
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import type { SearchResponse } from '@/types/music';
import { MockApiServer } from './support/mock-api-server';
import {
  chooseMenuAction,
  findArtistProfile,
  findResultsList,
  renderApp,
} from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';

describe('Search Results', () => {
  const mockApi = new MockApiServer();

  beforeAll(() => mockApi.start());
  beforeEach(() => mockApi.reset());
  afterAll(() => mockApi.stop());

  describe('initial render', () => {
    it('shows the artist, event, featuring section and results of a deep link', async () => {
      const search = await mockApi.readJson<SearchResponse>(
        '/api/search?q=laufey',
      );

      await renderApp(LAUFEY_RESULTS_URL);

      const resultsList = await findResultsList();
      expect(resultsList.getByTestId('top-artist-row')).toBeTruthy();
      expect(resultsList.getByText(search.upcomingEvent!.subtitle)).toBeTruthy();
      expect(resultsList.getByText(search.featuring!.heading)).toBeTruthy();
      for (const { title } of [...search.featuring!.items, ...search.results]) {
        expect(resultsList.getByText(title)).toBeTruthy();
      }
      for (const { label } of search.filters) {
        expect(screen.getByRole('button', { name: label })).toBeTruthy();
      }
    });

    it('keeps the keyboard closed and never flashes the empty state', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      expect(screen.getByLabelText('Loading')).toBeTruthy();
      expect(screen.queryByText(/No results found/)).toBeNull();
      expect(screen.getByTestId('search-input').props.autoFocus).toBe(false);
      await findResultsList();
    });
  });

  describe('live search', () => {
    it('queries the API with the typed text', async () => {
      const user = userEvent.setup();
      await renderApp('/search/results');

      await user.type(await screen.findByTestId('search-input'), 'falling');

      expect(await screen.findByText('Falling Behind')).toBeTruthy();
      const requests = await mockApi.readRequests();
      expect(requests).toContainEqual(
        expect.objectContaining({ path: '/api/search', query: 'q=falling' }),
      );
    });

    it('clears the query but keeps the filter chips', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_RESULTS_URL);
      await findResultsList();

      await user.press(screen.getByTestId('clear-search-button'));

      expect(screen.getByTestId('search-input').props.value).toBe('');
      expect(screen.queryByTestId('search-results-list')).toBeNull();
      expect(screen.queryByTestId('clear-search-button')).toBeNull();
      expect(await screen.findByTestId('filter-chip-songs')).toBeTruthy();
    });

    it('returns to Search Home from Cancel', async () => {
      const user = userEvent.setup();
      const app = await renderApp(LAUFEY_RESULTS_URL);
      await findResultsList();

      await user.press(screen.getByTestId('cancel-search-button'));

      await waitFor(() => expect(app.getPathname()).toBe('/search'));
    });
  });

  describe('filters', () => {
    it.each([
      { filter: 'songs', shown: 'Winter Wonderland', hidden: 'Best Laufey songs' },
      { filter: 'artists', shown: 'Artist', hidden: 'From The Start' },
      { filter: 'albums', shown: 'A Very Laufey Holiday', hidden: 'Lover Girl' },
      { filter: 'playlists', shown: 'Best Laufey songs', hidden: 'Lover Girl' },
      { filter: 'profiles', shown: 'Laufey Listeners Club', hidden: 'Lover Girl' },
    ])('narrows the results to $filter', async ({ filter, shown, hidden }) => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_RESULTS_URL);
      await findResultsList();

      await user.press(screen.getByTestId(`filter-chip-${filter}`));

      await waitFor(() => expect(screen.queryByText(hidden)).toBeNull());
      expect(await screen.findByText(shown)).toBeTruthy();
      expect(screen.getByTestId(`filter-chip-${filter}`)).toBeSelected();
    });

    it('returns to all results when the active chip is pressed again', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_RESULTS_URL);
      await findResultsList();
      await user.press(screen.getByTestId('filter-chip-albums'));
      await waitFor(() => expect(screen.queryByText('Lover Girl')).toBeNull());

      await user.press(screen.getByTestId('filter-chip-albums'));

      expect(await screen.findByText('Lover Girl')).toBeTruthy();
      expect(screen.getByTestId('filter-chip-albums')).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('names the query that has no results', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeTruthy();
    });

    it('shows an error and recovers after a retry', async () => {
      const user = userEvent.setup();
      await mockApi.disconnectApp();
      await renderApp(LAUFEY_RESULTS_URL);
      expect(
        await screen.findByText('Couldn’t load results', {}, { timeout: 4000 }),
      ).toBeTruthy();

      mockApi.connectApp();
      await user.press(screen.getByRole('button', { name: 'Try again' }));

      expect(await findResultsList()).toBeTruthy();
    });

    it('reverts an optimistic save the API never received', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_RESULTS_URL);
      const resultsList = await findResultsList();
      await mockApi.disconnectApp();

      await user.press(
        resultsList.getByTestId('save-button-track_from_the_start'),
      );

      await waitFor(() =>
        expect(
          resultsList.getByTestId('save-button-track_from_the_start'),
        ).not.toBeSelected(),
      );
    });
  });

  describe('overflow menu', () => {
    it('saves and removes a song', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_RESULTS_URL);
      const resultsList = await findResultsList();
      const openMenu = () =>
        user.press(
          resultsList.getByTestId('overflow-button-track_from_the_start'),
        );

      await chooseMenuAction(openMenu, 'Save to Library');
      await waitFor(() =>
        expect(
          resultsList.getByTestId('save-button-track_from_the_start'),
        ).toBeSelected(),
      );

      await chooseMenuAction(openMenu, 'Remove from Library');
      await waitFor(() =>
        expect(
          resultsList.getByTestId('save-button-track_from_the_start'),
        ).not.toBeSelected(),
      );
    });

    it('opens the artist profile', async () => {
      const user = userEvent.setup();
      const app = await renderApp(LAUFEY_RESULTS_URL);
      const resultsList = await findResultsList();

      await chooseMenuAction(
        () =>
          user.press(resultsList.getByTestId('overflow-button-track_lover_girl')),
        'Go to Artist',
      );

      expect(await findArtistProfile()).toBeTruthy();
      expect(app.getPathname()).toBe('/search/artist/laufey');
    });
  });
});
