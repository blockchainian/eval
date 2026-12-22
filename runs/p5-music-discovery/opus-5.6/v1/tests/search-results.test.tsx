import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';
import { observeActionMenus } from './support/action-menu';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { getSearchInput, renderApp } from './support/render-app';

const LAUFEY_RESULTS = '/search/results?q=laufey';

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
    it('renders each section of the search payload', async () => {
      const search = await mockApi.readJson<SearchResponse>(
        '/api/search?q=laufey',
      );

      await renderApp(LAUFEY_RESULTS);

      expect(await screen.findByText(search.featuring!.heading)).toBeTruthy();
      expect(screen.getByLabelText('Laufey, Verified, Artist')).toBeTruthy();
      expect(screen.getByText(search.upcomingEvent!.subtitle)).toBeTruthy();
      for (const result of search.results) {
        expect(screen.getByText(result.title)).toBeTruthy();
      }
    });

    it('pre-fills the query without raising the keyboard', async () => {
      await renderApp(LAUFEY_RESULTS);

      expect(getSearchInput()).toHaveProp('value', 'laufey');
      expect(getSearchInput()).toHaveProp('autoFocus', false);
    });

    it('shows loading instead of an empty state while the request is in flight', async () => {
      await renderApp(LAUFEY_RESULTS);

      expect(screen.queryByText(/No results found/)).toBeNull();
      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
    });
  });

  describe('live query', () => {
    it('replaces results as the query changes', async () => {
      await renderApp(LAUFEY_RESULTS);
      await screen.findByText('Santa Baby');

      await fireEvent.changeText(getSearchInput(), 'falling behind');

      expect(await screen.findByText('Falling Behind')).toBeTruthy();
      expect(screen.queryByText('Santa Baby')).toBeNull();
    });

    it('clears the query and its results', async () => {
      await renderApp(LAUFEY_RESULTS);
      await screen.findByText('Santa Baby');

      await fireEvent.press(
        screen.getByRole('button', { name: 'Clear search' }),
      );

      expect(getSearchInput()).toHaveProp('value', '');
      expect(screen.queryByText('Santa Baby')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    });

    it('returns to Search Home on cancel', async () => {
      await renderApp(LAUFEY_RESULTS);

      await fireEvent.press(screen.getByText('Cancel'));

      expect(await screen.findByText('Start browsing')).toBeTruthy();
      expect(screen.queryByTestId('search-input')).toBeNull();
    });
  });

  describe('filter chips', () => {
    it.each([
      ['Songs', 'Winter Wonderland', 'A Very Laufey Holiday'],
      ['Artists', 'Follow', 'From The Start'],
      ['Albums', 'A Very Laufey Holiday', 'From The Start'],
      ['Playlists', 'Laufey Radio', 'From The Start'],
      ['Profiles', 'Laufey Listeners Club', 'From The Start'],
    ])('narrows results to %s', async (chipLabel, includedText, excludedText) => {
      await renderApp(LAUFEY_RESULTS);

      await fireEvent.press(
        await screen.findByRole('button', { name: chipLabel }),
      );

      await waitFor(() => {
        expect(screen.queryByText(excludedText)).toBeNull();
      });
      expect(screen.getByText(includedText)).toBeTruthy();
      expect(screen.getByRole('button', { name: chipLabel })).toBeSelected();
    });

    it('resets to all results when the active chip is tapped again', async () => {
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Albums' }),
      );
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
      });

      await fireEvent.press(screen.getByRole('button', { name: 'Albums' }));

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Albums' })).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('explains when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeTruthy();
    });

    it('offers a retry that recovers from an unreachable API', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      await renderApp(LAUFEY_RESULTS);
      const retryButton = await screen.findByText(
        'Try again',
        {},
        { timeout: 4000 },
      );

      process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
      await fireEvent.press(retryButton);

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
    });
  });

  describe('cross-screen persistence', () => {
    it('carries follow from results to the artist profile and back', async () => {
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      );
      expect(await screen.findByText('Following')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await screen.findByText('36.2M monthly listeners');
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Following Laufey' }),
      );
      await waitFor(async () => {
        const artist = await mockApi.readJson<ArtistProfileResponse>(
          '/api/artists/laufey',
        );
        expect(artist.isFollowing).toBe(false);
      });

      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).toBeTruthy();
    });

    it('carries a saved event to the artist Events tab', async () => {
      const saveLabel =
        'Save Event • Madison Square Garden, New York to Library';
      const savedLabel =
        'Remove Event • Madison Square Garden, New York from Library';
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', { name: saveLabel }),
      );
      expect(
        await screen.findByRole('button', { name: savedLabel }),
      ).toBeSelected();

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await fireEvent.press(await screen.findByRole('tab', { name: 'Events' }));

      expect(
        await screen.findByRole('button', { name: savedLabel }),
      ).toBeSelected();
    });

    it('carries a saved song to the artist track menu', async () => {
      const actionMenus = observeActionMenus();
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', {
          name: 'Save From The Start to Library',
        }),
      );

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await screen.findByText('Popular');
      await waitFor(async () => {
        await fireEvent.press(
          screen.getByRole('button', {
            name: 'More options for From The Start',
          }),
        );
        expect(actionMenus.readLabels()).toContain('Remove from Library');
      });
    });
  });

  describe('overflow menu', () => {
    it('saves a song from the menu', async () => {
      const actionMenus = observeActionMenus();
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', {
          name: 'More options for Lover Girl',
        }),
      );

      await actionMenus.choose('Save to Library');

      expect(
        await screen.findByRole('button', {
          name: 'Remove Lover Girl from Library',
        }),
      ).toBeSelected();
    });

    it('opens the artist from the menu', async () => {
      const actionMenus = observeActionMenus();
      await renderApp(LAUFEY_RESULTS);
      await fireEvent.press(
        await screen.findByRole('button', {
          name: 'More options for Lover Girl',
        }),
      );

      await actionMenus.choose('Go to Artist');

      expect(await screen.findByText('36.2M monthly listeners')).toBeTruthy();
    });
  });
});
