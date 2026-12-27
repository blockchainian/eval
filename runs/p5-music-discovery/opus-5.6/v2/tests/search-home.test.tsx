import { screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { pressButton } from './support/interactions';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { openApp } from './support/render-app';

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

describe('Search home', () => {
  describe('content', () => {
    it('renders the discover feed from the API', async () => {
      await openApp('/search');

      expect(
        await screen.findByRole('button', { name: 'What do you want to listen to?' }),
      ).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Podcasts' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: '#sad girl' })).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: '2025 in Podcasts' }),
      ).toBeOnTheScreen();
    });

    it('recovers from a failed load with Try again', async () => {
      await mockApi.disconnect();
      await openApp('/search');
      await screen.findByText("Couldn't load Search");
      mockApi.reconnect();

      await pressButton('Try again');

      expect(
        await screen.findByRole('button', { name: 'Podcasts' }),
      ).toBeOnTheScreen();
    });
  });

  describe('navigation', () => {
    it('opens an empty search from the search bar', async () => {
      const app = await openApp('/search');

      await pressButton('What do you want to listen to?');

      expect(
        await screen.findByText('Search for something to play'),
      ).toBeOnTheScreen();
      expect(app.getPathnameWithParams()).toBe('/search/results');
    });

    it.each([
      { section: 'browse', title: 'Music', query: 'laufey' },
      { section: 'discover', title: '#avoidant', query: 'falling behind' },
    ])('searches for the query of a $section card', async ({ title, query }) => {
      await openApp('/search');

      await pressButton(title);

      expect(await screen.findByLabelText('Search query')).toHaveDisplayValue(
        query,
      );
    });
  });

  it('opens a native alert from the camera button', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await openApp('/search');

    await pressButton('Search with camera');

    expect(alertSpy).toHaveBeenCalledTimes(1);
  });
});
