import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';
import type { DiscoverPayload } from '@/types/music';

const UNREACHABLE_API_URL = 'http://127.0.0.1:1';

describe('Search Home', () => {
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

  describe('content', () => {
    it('renders the viewer, the search bar and every card from the API', async () => {
      const discover = await mockApi.getJson<DiscoverPayload>('/api/discover');
      const cards = [
        ...discover.startBrowsing,
        ...discover.discoverSomethingNew,
        ...discover.browseAll,
      ];

      await renderApp('/search');

      expect(
        await screen.findByRole('button', { name: discover.searchPlaceholder }),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText(discover.viewer.displayName)).toBeOnTheScreen();
      for (const card of cards) {
        expect(screen.getByRole('button', { name: card.title })).toBeOnTheScreen();
      }
    });
  });

  describe('navigation', () => {
    it('opens an empty search from the search bar', async () => {
      await renderApp('/search');

      const searchBar = await screen.findByRole('button', {
        name: 'What do you want to listen to?',
      });
      await fireEvent.press(searchBar);

      expect(await screen.findByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
      expect(screen.getByDisplayValue('')).toBeOnTheScreen();
    });

    it('opens results for the query of the pressed card', async () => {
      await renderApp('/search');

      const discoverCard = await screen.findByRole('button', { name: '#sad girl' });
      await fireEvent.press(discoverCard);

      expect(await screen.findByDisplayValue('lover girl')).toBeOnTheScreen();
    });
  });

  describe('camera', () => {
    it('opens a native alert', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp('/search');

      const cameraButton = await screen.findByRole('button', { name: 'Open camera' });
      await fireEvent.press(cameraButton);

      expect(alertSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('errors', () => {
    it('shows an error and loads the content after a retry', async () => {
      const reachableApiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = UNREACHABLE_API_URL;

      try {
        await renderApp('/search');
        expect(
          await screen.findByText("Couldn't load Search", {}, { timeout: 3000 }),
        ).toBeOnTheScreen();
      } finally {
        process.env.EXPO_PUBLIC_API_URL = reachableApiUrl;
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
    });
  });
});
