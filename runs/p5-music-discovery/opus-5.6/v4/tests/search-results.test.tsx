import { ActionSheetIOS } from 'react-native';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { renderApp } from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';

describe('Search Results', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(async () => {
    await mockApi.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await mockApi.stop();
  });

  describe('initial render', () => {
    it('binds every section of the live response for a deep-linked query', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      expect(screen.queryByText(/No results found/)).toBeNull();

      await screen.findByTestId('top-artist-row');
      const search = await mockApi.getJson<SearchResponse>(
        '/api/search?q=laufey',
      );

      expect(screen.getByTestId('search-input').props.value).toBe('laufey');
      expect(screen.getByText(search.upcomingEvent!.subtitle)).toBeOnTheScreen();
      expect(screen.getByText(search.featuring!.heading)).toBeOnTheScreen();
      for (const filter of search.filters) {
        expect(
          screen.getByRole('button', { name: filter.label }),
        ).toBeOnTheScreen();
      }
      for (const result of search.results) {
        const resultRow = screen.getByTestId(`search-result-${result.id}`);
        expect(within(resultRow).getByText(result.title)).toBeOnTheScreen();
      }
    });

    it('focuses the field when opened without a query', async () => {
      await renderApp('/search/results');

      const searchInput = await screen.findByTestId('search-input');

      expect(searchInput.props.autoFocus).toBe(true);
    });
  });

  describe('live search', () => {
    it('shows matches for the typed query and clears them with the clear button', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByTestId('top-artist-row');

      await fireEvent.changeText(
        screen.getByTestId('search-input'),
        'winter wonderland',
      );
      expect(await screen.findByText('Winter Wonderland')).toBeOnTheScreen();
      expect(screen.queryByTestId('top-artist-row')).toBeNull();

      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
      expect(screen.getByTestId('search-input').props.value).toBe('');
      expect(screen.queryByText('Winter Wonderland')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    });

    it('explains when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeOnTheScreen();
    });

    it('recovers from a failed request with Try again', async () => {
      const workingApiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';

      try {
        await renderApp(LAUFEY_RESULTS_URL);
        const retryLabel = await screen.findByText(
          'Try again',
          {},
          { timeout: 4000 },
        );
        process.env.EXPO_PUBLIC_API_URL = workingApiUrl;
        await fireEvent.press(retryLabel);

        expect(await screen.findByTestId('top-artist-row')).toBeOnTheScreen();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = workingApiUrl;
      }
    });

    it('returns to Search Home with Cancel', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByTestId('top-artist-row');

      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(await screen.findByText('Browse all')).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      ['Songs', 'Falling Behind'],
      ['Artists', 'Artist'],
      ['Albums', 'A Very Laufey Holiday'],
      ['Playlists', 'Laufey Radio'],
      ['Profiles', 'Laufey Listeners Club'],
    ])('re-queries for %s and resets to all', async (filterLabel, expectedText) => {
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByText('Featuring Laufey');

      await fireEvent.press(screen.getByRole('button', { name: filterLabel }));
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      });
      expect(screen.getByText(expectedText)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: filterLabel })).toBeSelected();

      await fireEvent.press(screen.getByRole('button', { name: filterLabel }));
      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
    });
  });

  describe('sync with Artist Profile', () => {
    it('keeps Follow in sync in both directions', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      );
      await screen.findByRole('button', { name: 'Following Laufey' });

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await screen.findByText('36.2M monthly listeners');
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Following Laufey' }),
      );
      await screen.findByRole('button', { name: 'Follow Laufey' });
      await fireEvent.press(screen.getByRole('button', { name: /back/i }));

      await screen.findByTestId('top-artist-row');
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).toBeOnTheScreen();
      await waitFor(async () => {
        const artist = await mockApi.getJson<ArtistProfileResponse>(
          '/api/artists/laufey',
        );
        expect(artist.isFollowing).toBe(false);
      });
    });

    it('shows a saved event as saved under Events', async () => {
      const eventSaveTestId = 'save-event_laufey_msg_dec12';
      await renderApp(LAUFEY_RESULTS_URL);
      await fireEvent.press(await screen.findByTestId(eventSaveTestId));
      await waitFor(() => {
        expect(screen.getByTestId(eventSaveTestId)).toBeSelected();
      });

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await fireEvent.press(await screen.findByRole('tab', { name: 'Events' }));

      expect(await screen.findByTestId(eventSaveTestId)).toBeSelected();
    });
  });

  describe('overflow menu', () => {
    it('saves the song and opens its artist', async () => {
      const showActionSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation(() => {});
      await renderApp(LAUFEY_RESULTS_URL);
      const menuButton = await screen.findByRole('button', {
        name: 'More options for Lover Girl',
      });

      await fireEvent.press(menuButton);
      const [menuOptions, selectMenuOption] = showActionSheet.mock.calls[0];
      expect(menuOptions.options).toEqual([
        'Save to Library',
        'Go to Artist',
        'Cancel',
      ]);

      await act(() => selectMenuOption(0));
      await waitFor(() => {
        expect(screen.getByTestId('save-track_lover_girl')).toBeSelected();
      });

      await act(() => selectMenuOption(1));
      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });
  });
});
