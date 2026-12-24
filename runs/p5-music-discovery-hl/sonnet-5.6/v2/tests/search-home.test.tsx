import { Alert } from 'react-native';
import { fireEvent, screen } from 'expo-router/testing-library';
import { useMockApi } from './support/mock-api-process';
import { renderApp } from './support/render-app';

describe('Search Home', () => {
  useMockApi();

  describe('content', () => {
    it('renders the viewer, placeholder and every browse section from the API', async () => {
      await renderApp('/search');

      expect(await screen.findByText('What do you want to listen to?')).toBeTruthy();
      expect(screen.getByText('A')).toBeTruthy();
      for (const title of ['Music', 'Live Events', '#avoidant', '2025 in Podcasts']) {
        expect(screen.getByText(title)).toBeTruthy();
      }
    });

    it('shows an error state and recovers on retry', async () => {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `${apiUrl}/unavailable`;
      await renderApp('/search');
      const retryButton = await screen.findByLabelText('Try again', {}, { timeout: 5000 });

      process.env.EXPO_PUBLIC_API_URL = apiUrl;
      await fireEvent.press(retryButton);

      expect(await screen.findByText('Start browsing')).toBeTruthy();
    }, 10000);
  });

  describe('navigation', () => {
    it('opens empty search results from the search bar', async () => {
      const app = await renderApp('/search');

      await fireEvent.press(await screen.findByLabelText('What do you want to listen to?'));

      expect(app.getPathnameWithParams()).toBe('/search/results');
    });

    it.each(['Podcasts', '#avoidant', '2025 in Music'])(
      'opens search results with the query of the %s tile',
      async (tileTitle) => {
        const expectedQueries: Record<string, string> = {
          Podcasts: 'podcasts',
          '#avoidant': 'falling behind',
          '2025 in Music': 'laufey',
        };
        const app = await renderApp('/search');

        await fireEvent.press(await screen.findByLabelText(tileTitle));

        expect(app.getPathname()).toBe('/search/results');
        expect(app.getSearchParams()).toEqual({ q: expectedQueries[tileTitle] });
      },
    );
  });

  describe('camera', () => {
    it('opens a native alert', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp('/search');

      await fireEvent.press(await screen.findByLabelText('Search with camera'));

      expect(alertSpy).toHaveBeenCalledWith('Camera search', expect.any(String));
      alertSpy.mockRestore();
    });
  });
});
