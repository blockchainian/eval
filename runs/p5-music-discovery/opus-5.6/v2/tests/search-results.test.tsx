import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { setUpMockApiServer } from './support/mock-api-server';
import { chooseFromActionSheet } from './support/native-dialogs';
import { pressButton, renderApp } from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';

const mockApi = setUpMockApiServer();

afterEach(() => {
  jest.restoreAllMocks();
});

async function typeQuery(query: string) {
  const searchInput = await screen.findByLabelText('Search query');
  await fireEvent.changeText(searchInput, query);
}

/** Every result row has a save button, so their names list the results in order. */
function getSaveableTitles(): string[] {
  const saveButtons = screen.queryAllByRole('button', {
    name: /^Save .+ to library$/,
  });

  return saveButtons.map((button) =>
    String(button.props.accessibilityLabel).replace(/^Save | to library$/g, ''),
  );
}

describe('Search results', () => {
  describe('query', () => {
    it('shows every kind of result for the deep-linked query', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      expect(
        await screen.findByRole('button', { name: 'Laufey, verified, Artist' }),
      ).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
      expect(getSaveableTitles()).toEqual([
        'Laufey on Dec 12',
        'From The Start',
        'A Very Laufey Holiday',
        'Lover Girl',
        'Best Laufey songs',
        'Santa Baby',
      ]);
    });

    it('replaces the results as the query is typed', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByText('Featuring Laufey');

      await typeQuery('winter');

      await waitFor(() => {
        expect(getSaveableTitles()).toEqual(['Winter Wonderland']);
      });
    });

    it('returns to the search prompt when the query is cleared', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('Clear search');

      expect(
        await screen.findByText(
          'Find songs, artists, albums, playlists and profiles',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
      expect(
        screen.queryByRole('button', { name: 'Clear search' }),
      ).not.toBeOnTheScreen();
    });

    it('says when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results for “zzzz”'),
      ).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      {
        filter: 'Songs',
        titles: [
          'From The Start',
          'Lover Girl',
          'Santa Baby',
          'Winter Wonderland',
          'Falling Behind',
        ],
      },
      { filter: 'Albums', titles: ['A Very Laufey Holiday'] },
      {
        filter: 'Playlists',
        titles: [
          'Best Laufey songs',
          'This Is Laufey',
          'Laufey Radio',
          'Pop Rising presents Best Pop Songs of 2025',
        ],
      },
      { filter: 'Profiles', titles: ['Laufey Listeners Club'] },
    ])('shows only matching $filter', async ({ filter, titles }) => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton(filter);

      await waitFor(() => {
        expect(getSaveableTitles()).toEqual(titles);
      });
      expect(screen.getByRole('button', { name: filter })).toBeSelected();
    });

    it('shows only the top artist for Artists', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByText('Featuring Laufey');

      await pressButton('Artists');

      await waitFor(() => {
        expect(getSaveableTitles()).toEqual([]);
        expect(
          screen.getByRole('button', { name: 'Laufey, verified, Artist' }),
        ).toBeOnTheScreen();
      });
    });

    it('returns to all results when the active filter is pressed again', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await pressButton('Albums');
      await waitFor(() => {
        expect(getSaveableTitles()).toEqual(['A Very Laufey Holiday']);
      });

      await pressButton('Albums');

      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Albums' })).not.toBeSelected();
    });
  });

  describe('navigation', () => {
    it('returns to Search home from Cancel', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('Cancel');

      expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
    });

    it('opens the artist profile from the top artist row', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('Laufey, verified, Artist');

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });

    it('opens the artist profile from a song menu', async () => {
      chooseFromActionSheet('Go to Artist');
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('More options for Lover Girl');

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });
  });

  describe('when the API is unavailable', () => {
    it('shows an error and loads the results after trying again', async () => {
      await mockApi.disconnectApp();
      await renderApp(LAUFEY_RESULTS_URL);
      expect(
        await screen.findByText('Unable to load search results'),
      ).toBeOnTheScreen();

      mockApi.reconnectApp();
      await pressButton('Try again');

      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
    });
  });
});
