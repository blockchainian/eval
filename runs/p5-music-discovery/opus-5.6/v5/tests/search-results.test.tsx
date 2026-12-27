import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

describe('Search results', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(() => mockApi.reset());

  afterAll(() => mockApi.stop());

  describe('initial render', () => {
    it('shows the live matches of a deep-linked query', async () => {
      await renderApp('/search/results?q=laufey');

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByDisplayValue('laufey')).toHaveProp('autoFocus', false);
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeTruthy();
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
    });

    it('focuses the input and prompts for a search without a query', async () => {
      await renderApp('/search/results');

      expect(screen.getByText('Play what you love')).toBeTruthy();
      expect(screen.getByTestId('search-input')).toHaveProp('autoFocus', true);
    });
  });

  describe('live search', () => {
    it('re-queries as the text changes', async () => {
      await renderApp('/search/results?q=laufey');
      await screen.findByText('Featuring Laufey');

      await fireEvent.changeText(
        screen.getByTestId('search-input'),
        'falling behind',
      );

      expect(await screen.findByText('Falling Behind')).toBeTruthy();
      expect(screen.queryByText('Featuring Laufey')).toBeNull();
    });

    it('explains when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(screen.queryByText(/No results found/)).toBeNull();
      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeTruthy();
    });

    it('clears the query', async () => {
      await renderApp('/search/results?q=laufey');
      await screen.findByText('Featuring Laufey');

      await fireEvent.press(screen.getByLabelText('Clear search'));

      expect(screen.getByTestId('search-input')).toHaveProp('value', '');
      expect(screen.getByText('Play what you love')).toBeTruthy();
      expect(screen.queryByText('Featuring Laufey')).toBeNull();
    });

    it('recovers from a failed request on retry', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      try {
        await renderApp('/search/results?q=laufey');
        await screen.findByText(
          'Unable to load search results',
          {},
          { timeout: 4000 },
        );
      } finally {
        process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
      }

      await fireEvent.press(screen.getByLabelText('Try again'));

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
    });
  });

  describe('filters', () => {
    it.each([
      { filterLabel: 'Songs', match: 'Winter Wonderland', hidden: 'Artist' },
      { filterLabel: 'Artists', match: 'Artist', hidden: 'Lover Girl' },
      {
        filterLabel: 'Albums',
        match: 'A Very Laufey Holiday',
        hidden: 'Lover Girl',
      },
      { filterLabel: 'Playlists', match: 'Laufey Radio', hidden: 'Lover Girl' },
      {
        filterLabel: 'Profiles',
        match: 'Laufey Listeners Club',
        hidden: 'Lover Girl',
      },
    ])(
      'narrows the results to $filterLabel',
      async ({ filterLabel, match, hidden }) => {
        await renderApp('/search/results?q=laufey');
        const filterChip = await screen.findByLabelText(filterLabel);

        await fireEvent.press(filterChip);

        await waitFor(() => expect(screen.queryByText(hidden)).toBeNull());
        expect(screen.getByText(match)).toBeTruthy();
        expect(screen.getByLabelText(filterLabel)).toBeSelected();
      },
    );

    it('returns to all results when the active chip is tapped', async () => {
      await renderApp('/search/results?q=laufey');
      await fireEvent.press(await screen.findByLabelText('Albums'));
      await waitFor(() =>
        expect(screen.queryByText('Featuring Laufey')).toBeNull(),
      );

      await fireEvent.press(screen.getByLabelText('Albums'));

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByLabelText('Albums')).not.toBeSelected();
    });
  });

  describe('navigation', () => {
    it('opens the artist profile from the top artist row', async () => {
      const app = await renderApp('/search/results?q=laufey');

      await fireEvent.press(await screen.findByTestId('top-artist-row'));

      expect(app.getPathname()).toBe('/search/artist/laufey');
    });

    it('returns to the search home on cancel', async () => {
      const app = await renderApp('/search/results?q=laufey');

      await fireEvent.press(screen.getByLabelText('Cancel'));

      expect(app.getPathname()).toBe('/search');
    });
  });
});
