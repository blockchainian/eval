import { Alert } from 'react-native';
import { fireEvent, screen, testRouter, waitFor } from 'expo-router/testing-library';
import type { DiscoverPayload } from '@/types/music';
import { setupMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

const api = setupMockApi();

async function renderSearchHome(): Promise<DiscoverPayload> {
  const discover = await api.request<DiscoverPayload>('/api/discover');
  await renderApp('/search');
  await waitFor(() => expect(screen.getByText(discover.searchPlaceholder)).toBeTruthy());
  return discover;
}

describe('Search Home', () => {
  describe('initial render', () => {
    it('binds the viewer, search placeholder and every browse section to live API data', async () => {
      const discover = await renderSearchHome();

      expect(screen).toHavePathname('/search');
      expect(screen.getByRole('header', { name: 'Search' })).toBeTruthy();
      expect(screen.getByText(discover.viewer.initial)).toBeTruthy();
      expect(screen.getByRole('header', { name: 'Start browsing' })).toBeTruthy();
      expect(screen.getByRole('header', { name: 'Discover something new' })).toBeTruthy();
      expect(screen.getByRole('header', { name: 'Browse all' })).toBeTruthy();

      const cards = [
        ...discover.startBrowsing,
        ...discover.discoverSomethingNew,
        ...discover.browseAll,
      ];
      for (const card of cards) {
        expect(screen.getByRole('button', { name: card.title })).toBeTruthy();
      }
    });
  });

  describe('navigation', () => {
    it('opens results for each card query and returns to Search', async () => {
      const discover = await renderSearchHome();
      const cards = [
        ...discover.startBrowsing,
        ...discover.discoverSomethingNew,
        ...discover.browseAll,
      ];

      for (const card of cards) {
        await fireEvent.press(screen.getByRole('button', { name: card.title }));

        expect(screen).toHavePathname('/search/results');
        expect(screen).toHaveSearchParams({ q: card.query });
        await waitFor(() =>
          expect(screen.getByDisplayValue(card.query)).toBeTruthy(),
        );

        await testRouter.back('/search');
      }
    });

    it('opens an empty, auto-focused search from the search bar', async () => {
      const discover = await renderSearchHome();

      await fireEvent.press(screen.getByRole('search', { name: discover.searchPlaceholder }));

      expect(screen).toHavePathname('/search/results');
      const input = screen.getByLabelText('Search query');
      expect(input.props.autoFocus).toBe(true);
      await waitFor(() => expect(screen.getByText('Play what you love')).toBeTruthy());
    });

    it('opens a native alert from the camera button', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderSearchHome();

      await fireEvent.press(screen.getByRole('button', { name: 'Search with camera' }));

      expect(alertSpy).toHaveBeenCalledWith('Search with camera', expect.any(String), expect.any(Array));
      alertSpy.mockRestore();
    });

    it('switches to the placeholder tabs without crashing', async () => {
      await renderSearchHome();

      for (const [label, pathname] of [
        ['Home', '/home'],
        ['Your Library', '/library'],
        ['Create', '/create'],
        ['Search', '/search'],
      ] as const) {
        await fireEvent.press(screen.getByText(label));
        expect(screen).toHavePathname(pathname);
      }
    });
  });

  describe('edge states', () => {
    it('shows an error with retry when the API is unreachable, then recovers', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      await renderApp('/search');

      await waitFor(() => expect(screen.getByText("Couldn't load Search")).toBeTruthy());

      process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

      await waitFor(() =>
        expect(screen.getByRole('header', { name: 'Start browsing' })).toBeTruthy(),
      );
    });
  });
});
