import { Alert } from 'react-native';
import { screen, userEvent } from '@testing-library/react-native';
import type { DiscoverPayload } from '@/types/music';
import { MockApiServer } from './support/mock-api-server';
import { findResultsList, renderApp } from './support/render-app';

describe('Search Home', () => {
  const mockApi = new MockApiServer();

  beforeAll(() => mockApi.start());
  beforeEach(() => mockApi.reset());
  afterAll(() => mockApi.stop());

  describe('initial render', () => {
    it('opens by default and shows every item of the discover feed', async () => {
      const discover = await mockApi.readJson<DiscoverPayload>('/api/discover');

      const app = await renderApp('/');

      expect(await screen.findByText(discover.searchPlaceholder)).toBeTruthy();
      expect(app.getPathname()).toBe('/search');
      expect(screen.getByText(discover.viewer.initial)).toBeTruthy();
      const tiles = [
        ...discover.startBrowsing,
        ...discover.discoverSomethingNew,
        ...discover.browseAll,
      ];
      for (const tile of tiles) {
        expect(screen.getByText(tile.title)).toBeTruthy();
      }
    });

    it('offers a retry that recovers when the API is unreachable', async () => {
      const user = userEvent.setup();
      await mockApi.disconnectApp();
      await renderApp('/search');
      const retryButton = await screen.findByRole(
        'button',
        { name: 'Try again' },
        { timeout: 4000 },
      );

      mockApi.connectApp();
      await user.press(retryButton);

      expect(await screen.findByTestId('search-bar')).toBeTruthy();
    });
  });

  describe('navigation', () => {
    it('opens an empty, focused search from the search bar', async () => {
      const user = userEvent.setup();
      const app = await renderApp('/search');

      await user.press(await screen.findByTestId('search-bar'));

      const searchInput = await screen.findByTestId('search-input');
      expect(searchInput.props.value).toBe('');
      expect(searchInput.props.autoFocus).toBe(true);
      expect(app.getPathname()).toBe('/search/results');
    });

    it.each([
      { tileTestId: 'browse-tile-cat_music', expectedQuery: 'laufey' },
      { tileTestId: 'discover-card-disc_avoidant', expectedQuery: 'falling behind' },
      { tileTestId: 'browse-tile-browse_2025_music', expectedQuery: 'laufey' },
    ])(
      'searches for "$expectedQuery" from $tileTestId',
      async ({ tileTestId, expectedQuery }) => {
        const user = userEvent.setup();
        await renderApp('/search');

        await user.press(await screen.findByTestId(tileTestId));

        const searchInput = await screen.findByTestId('search-input');
        expect(searchInput.props.value).toBe(expectedQuery);
        expect(searchInput.props.autoFocus).toBe(false);
        expect(await findResultsList()).toBeTruthy();
      },
    );

    it('opens a native alert from the camera button', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const user = userEvent.setup();
      await renderApp('/search');

      await user.press(await screen.findByTestId('camera-button'));

      expect(showAlert).toHaveBeenCalledTimes(1);
      showAlert.mockRestore();
    });
  });
});
