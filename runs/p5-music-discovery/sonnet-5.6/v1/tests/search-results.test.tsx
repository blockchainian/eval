import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ActionSheetIOS } from 'react-native';
import { renderApp } from './support/render-app';
import { startMockApi, type MockApi } from './support/mock-api';

describe('search results', () => {
  // Real network requests and a cold first render exceed the 5s default.
  jest.setTimeout(20000);

  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
    await api.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await api.stop();
  });

  async function openResults(query = 'laufey') {
    const app = await renderApp(`/search/results?q=${query}`);
    await screen.findByText('From The Start');
    return app;
  }

  async function typeQuery(query: string) {
    await fireEvent.changeText(screen.getByLabelText('Search query'), query);
  }

  describe('query', () => {
    it('renders live results for the q param', async () => {
      await openResults();

      expect(screen.getByLabelText('Search query').props.value).toBe('laufey');
      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByLabelText('Follow Laufey')).toBeTruthy();
    });

    it('searches again as the query is typed', async () => {
      await openResults();

      await typeQuery('holiday');

      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());
      expect(screen.getByText('A Very Laufey Holiday')).toBeTruthy();
    });

    it('reacts when the q param changes', async () => {
      const app = await renderApp('/search/results?q=zzzz');
      await screen.findByText(/No results found/);
      const { router } = jest.requireActual('expo-router');

      await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
      await act(async () => {
        router.setParams({ q: 'laufey' });
      });

      expect(await screen.findByText('From The Start')).toBeTruthy();
      expect(screen.getByLabelText('Search query').props.value).toBe('laufey');
    });

    it('clears the query', async () => {
      await openResults();

      await fireEvent.press(screen.getByLabelText('Clear search'));

      expect(screen.getByLabelText('Search query').props.value).toBe('');
      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());
      expect(screen.queryByLabelText('Clear search')).toBeNull();
    });

    it('returns to search home on cancel', async () => {
      const app = await openResults();

      await fireEvent.press(screen.getByLabelText('Cancel'));

      await waitFor(() => expect(app.getPathname()).toBe('/search'));
    });
  });

  describe('filters', () => {
    it.each([
      ['Songs', 'From The Start', 'A Very Laufey Holiday'],
      ['Albums', 'A Very Laufey Holiday', 'From The Start'],
    ])('narrows results with %s and toggles back to all', async (chip, kept, hidden) => {
      await openResults();

      await fireEvent.press(screen.getByRole('button', { name: chip }));
      await waitFor(() => expect(screen.queryByText(hidden)).toBeNull());
      expect(screen.getByText(kept)).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: chip, selected: true }));
      expect(await screen.findByText(hidden)).toBeTruthy();
    });

    it.each(['Artists', 'Playlists', 'Profiles'])('selects and resets %s', async (chip) => {
      await openResults();

      await fireEvent.press(screen.getByRole('button', { name: chip }));
      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());

      await fireEvent.press(screen.getByRole('button', { name: chip, selected: true }));
      expect(await screen.findByText('From The Start')).toBeTruthy();
    });
  });

  describe('edge states', () => {
    it('shows a no-results message', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(await screen.findByText(/No results found/)).toBeTruthy();
    });

    it('shows an error when the request fails', async () => {
      await openResults();
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';

      await typeQuery('holiday');

      const errorMessage = await screen.findByText(
        'Unable to load search results.',
        {},
        { timeout: 10000 },
      );
      expect(errorMessage).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Songs' })).toBeTruthy();
    });
  });

  describe('actions', () => {
    it('follows the top artist', async () => {
      await openResults();

      await fireEvent.press(screen.getByLabelText('Follow Laufey'));

      expect(await screen.findByLabelText('Following Laufey')).toBeTruthy();
    });

    it('saves a result', async () => {
      await openResults();

      await fireEvent.press(screen.getByLabelText('Save From The Start to Library'));

      expect(await screen.findByLabelText('Remove From The Start from Library')).toBeTruthy();
    });

    it.each([
      ['Save to Library', 0],
      ['Go to Artist', 1],
    ])('runs %s from the overflow menu', async (label, optionIndex) => {
      const showSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation((options, onSelect) => {
          expect(options.options[optionIndex]).toBe(label);
          onSelect(optionIndex);
        });
      const app = await openResults();

      await fireEvent.press(screen.getByLabelText('More options for From The Start'));

      expect(showSheet).toHaveBeenCalled();
      await waitFor(() => {
        const isSaved = screen.queryByLabelText('Remove From The Start from Library') !== null;
        const isOnArtist = app.getPathname() === '/search/artist/laufey';
        expect(optionIndex === 0 ? isSaved : isOnArtist).toBe(true);
      });
    });

    it('opens the artist profile from the top artist row', async () => {
      const app = await openResults();

      await fireEvent.press(screen.getByLabelText('Laufey, Artist, verified'));

      await waitFor(() => expect(app.getPathname()).toBe('/search/artist/laufey'));
    });
  });
});
