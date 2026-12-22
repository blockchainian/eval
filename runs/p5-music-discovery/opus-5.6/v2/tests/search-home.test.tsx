import { screen } from '@testing-library/react-native';
import { setUpMockApiServer } from './support/mock-api-server';
import { spyOnAlert } from './support/native-dialogs';
import { pressButton, renderApp } from './support/render-app';

const mockApi = setUpMockApiServer();

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Search home', () => {
  describe('content', () => {
    it.each([
      {
        section: 'Start browsing',
        titles: ['Music', 'Podcasts', 'Audiobooks', 'Live Events'],
      },
      {
        section: 'Discover something new',
        titles: ['Music for you', '#avoidant', '#sad girl'],
      },
      {
        section: 'Browse all',
        titles: ['2025 in Music', '2025 in Podcasts'],
      },
    ])('shows the $section cards from the API', async ({ section, titles }) => {
      await renderApp('/search');

      expect(await screen.findByText(section)).toBeOnTheScreen();
      for (const title of titles) {
        expect(screen.getByRole('button', { name: title })).toBeOnTheScreen();
      }
    });

    it('shows the viewer initial next to the Search heading', async () => {
      await renderApp('/search');

      expect(await screen.findByText('A')).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Search' })).toBeOnTheScreen();
    });
  });

  describe('navigation', () => {
    it('opens an empty search from the search bar', async () => {
      await renderApp('/search');

      await pressButton('What do you want to listen to?');

      const searchInput = await screen.findByLabelText('Search query');
      expect(searchInput).toHaveDisplayValue('');
    });

    it.each([
      { section: 'Start browsing', title: 'Podcasts', query: 'podcasts' },
      {
        section: 'Discover something new',
        title: '#avoidant',
        query: 'falling behind',
      },
      { section: 'Browse all', title: '2025 in Music', query: 'laufey' },
    ])('searches for the query of a $section card', async ({ title, query }) => {
      await renderApp('/search');

      await pressButton(title);

      const searchInput = await screen.findByLabelText('Search query');
      expect(searchInput).toHaveDisplayValue(query);
    });

    it('opens a native alert from the camera button', async () => {
      const alertSpy = spyOnAlert();
      await renderApp('/search');

      await pressButton('Open camera');

      expect(alertSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('when the API is unavailable', () => {
    it('shows an error and loads the cards after trying again', async () => {
      await mockApi.disconnectApp();
      await renderApp('/search');
      expect(await screen.findByText('Unable to load Search')).toBeOnTheScreen();

      mockApi.reconnectApp();
      await pressButton('Try again');

      expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
      expect(screen.queryByText('Unable to load Search')).not.toBeOnTheScreen();
    });
  });
});
