import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { setUpMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

const RESULT_ROW_ID = /^result-(?!overflow-)/;

function readResultIds(): string[] {
  return screen
    .queryAllByTestId(RESULT_ROW_ID)
    .map((resultRow) => String(resultRow.props.testID).replace('result-', ''));
}

describe('Search Results', () => {
  const mockApi = setUpMockApi();

  describe('opened with a query', () => {
    it('shows the artist, event, featuring playlists and results from the API', async () => {
      await renderApp('/search/results?q=laufey');

      expect(await screen.findByTestId('top-artist-laufey')).toBeOnTheScreen();
      expect(screen.getByTestId('event-event_laufey_msg_dec12')).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
      expect(readResultIds()).toEqual([
        'track_from_the_start',
        'album_very_laufey_holiday',
        'track_lover_girl',
        'playlist_best_laufey_songs',
        'track_santa_baby',
      ]);
    });

    it('fills the input without raising the keyboard', async () => {
      await renderApp('/search/results?q=laufey');

      const searchInput = await screen.findByTestId('search-input');

      expect(searchInput).toHaveDisplayValue('laufey');
      expect(searchInput.props.autoFocus).toBe(false);
    });
  });

  describe('search input', () => {
    it('searches as the user types', async () => {
      await renderApp('/search/results');

      await fireEvent.changeText(await screen.findByTestId('search-input'), 'winter');

      await waitFor(() => expect(readResultIds()).toEqual(['track_winter_wonderland']));
    });

    it('returns to the empty prompt when cleared', async () => {
      await renderApp('/search/results?q=laufey');
      await screen.findByTestId('top-artist-laufey');

      await fireEvent.press(screen.getByTestId('clear-search'));

      expect(await screen.findByText('Play what you love')).toBeOnTheScreen();
      expect(screen.getByTestId('search-input')).toHaveDisplayValue('');
      expect(screen.queryByTestId('top-artist-laufey')).toBeNull();
    });

    it('goes back to Search Home on Cancel', async () => {
      await renderApp('/search/results?q=laufey');

      await fireEvent.press(await screen.findByTestId('cancel-search'));

      await waitFor(() => expect(screen).toHavePathname('/search'));
      expect(await screen.findByTestId('search-bar')).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      {
        label: 'Songs',
        filterKey: 'songs',
        artistCount: 0,
        resultIds: [
          'track_from_the_start',
          'track_lover_girl',
          'track_santa_baby',
          'track_winter_wonderland',
          'track_falling_behind',
        ],
      },
      { label: 'Artists', filterKey: 'artists', artistCount: 1, resultIds: [] },
      {
        label: 'Albums',
        filterKey: 'albums',
        artistCount: 0,
        resultIds: ['album_very_laufey_holiday'],
      },
      {
        label: 'Playlists',
        filterKey: 'playlists',
        artistCount: 0,
        resultIds: [
          'playlist_best_laufey_songs',
          'pl_this_is_laufey',
          'pl_laufey_radio',
          'pl_pop_rising_2025',
        ],
      },
      {
        label: 'Profiles',
        filterKey: 'profiles',
        artistCount: 0,
        resultIds: ['profile_laufey_club'],
      },
    ])('shows only $label', async ({ label, filterKey, artistCount, resultIds }) => {
      await renderApp('/search/results?q=laufey');
      await screen.findByTestId('top-artist-laufey');

      const filterChip = screen.getByTestId(`filter-${filterKey}`);
      expect(filterChip).toHaveTextContent(label);
      await fireEvent.press(filterChip);

      await waitFor(() => expect(readResultIds()).toEqual(resultIds));
      expect(screen.queryAllByTestId('top-artist-laufey')).toHaveLength(artistCount);
      expect(screen.getByTestId(`filter-${filterKey}`)).toBeSelected();
    });

    it('shows everything again when the active filter is tapped', async () => {
      await renderApp('/search/results?q=laufey');
      await fireEvent.press(await screen.findByTestId('filter-albums'));
      await waitFor(() => expect(readResultIds()).toEqual(['album_very_laufey_holiday']));

      await fireEvent.press(screen.getByTestId('filter-albums'));

      expect(await screen.findByTestId('top-artist-laufey')).toBeOnTheScreen();
      expect(readResultIds()).toHaveLength(5);
      expect(screen.getByTestId('filter-albums')).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('names the query that has no results', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(await screen.findByText('No results found for "zzzz"')).toBeOnTheScreen();
    });

    it('shows an error when the API is unreachable, then recovers on retry', async () => {
      await mockApi.disconnectApp();
      await renderApp('/search/results?q=laufey');
      expect(await screen.findByText("Couldn't load results")).toBeOnTheScreen();

      mockApi.reconnectApp();
      await fireEvent.press(screen.getByText('Try again'));

      expect(await screen.findByTestId('top-artist-laufey')).toBeOnTheScreen();
      expect(screen.queryByText("Couldn't load results")).toBeNull();
    });
  });
});
