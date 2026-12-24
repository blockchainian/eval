import net from 'node:net';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from './support/render-app';
import { startMockApi, type MockApi } from './support/mock-api';

describe('Search Home', () => {
  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  beforeEach(async () => {
    await api.reset();
    process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
  });

  afterAll(async () => {
    await api.stop();
  });

  describe('rendering', () => {
    it('shows the viewer, search placeholder and every API-backed section', async () => {
      await renderApp('/search');

      expect(await screen.findByText('What do you want to listen to?')).toBeTruthy();
      for (const visibleText of ['A', 'Start browsing', 'Live Events', 'Discover something new', '#sad girl', 'Browse all', '2025 in Podcasts']) {
        expect(screen.getByText(visibleText)).toBeTruthy();
      }
    });

    it('shows a loading indicator before the feed arrives', async () => {
      await renderApp('/search');

      expect(screen.getByLabelText('Loading Search')).toBeTruthy();
      expect(await screen.findByText('Browse all')).toBeTruthy();
    });

    it('shows an error with a retry that recovers', async () => {
      // Drops connections late, so the failure lands after renderApp restores real timers.
      const brokenServer = net.createServer((socket) => setTimeout(() => socket.destroy(), 200));
      await new Promise<void>((resolve) => brokenServer.listen(0, '127.0.0.1', resolve));
      const { port } = brokenServer.address() as net.AddressInfo;
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${port}`;
      await renderApp('/search');
      const retryButton = await screen.findByText('Try again', {}, { timeout: 4000 });

      process.env.EXPO_PUBLIC_API_URL = api.baseUrl;
      await fireEvent.press(retryButton);

      expect(await screen.findByText('Browse all')).toBeTruthy();
      brokenServer.close();
    });
  });

  describe('interactions', () => {
    it('opens an empty search from the search bar', async () => {
      const app = await renderApp('/search');
      const searchBar = await screen.findByLabelText('What do you want to listen to?');

      await fireEvent.press(searchBar);

      expect(app.getPathname()).toBe('/search/results');
    });

    it.each([
      ['Podcasts', 'podcasts'],
      ['#avoidant', 'falling behind'],
      ['2025 in Music', 'laufey'],
    ])('searches for the query of the %s card', async (cardTitle, expectedQuery) => {
      const app = await renderApp('/search');
      const card = await screen.findByLabelText(cardTitle);

      await fireEvent.press(card);

      expect(app.getPathname()).toBe('/search/results');
      expect(app.getSearchParams()).toEqual({ q: expectedQuery });
    });

    it('shows a native alert from the camera icon', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp('/search');
      const cameraButton = await screen.findByLabelText('Open camera');

      await fireEvent.press(cameraButton);

      expect(alertSpy).toHaveBeenCalledWith('Camera search', expect.any(String));
      alertSpy.mockRestore();
    });
  });
});
