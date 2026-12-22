import { screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useMockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

describe('Search home', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('content', () => {
    it('renders every discover section from the API', async () => {
      await renderApp('/search');

      await screen.findByRole('button', {
        name: 'What do you want to listen to?',
      });

      for (const heading of [
        'Start browsing',
        'Discover something new',
        'Browse all',
      ]) {
        expect(screen.getByRole('header', { name: heading })).toBeOnTheScreen();
      }
      for (const tileTitle of [
        'Music',
        'Podcasts',
        'Audiobooks',
        'Live Events',
        'Music for you',
        '#avoidant',
        '#sad girl',
        '2025 in Music',
        '2025 in Podcasts',
      ]) {
        expect(
          screen.getByRole('button', { name: tileTitle }),
        ).toBeOnTheScreen();
      }
    });
  });

  describe('navigation', () => {
    it('opens an empty search from the search bar', async () => {
      await renderApp('/search');
      const searchBar = await screen.findByRole('button', {
        name: 'What do you want to listen to?',
      });

      await userEvent.press(searchBar);

      expect(await screen.findByText('Find what you love')).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
    });

    it.each([
      { section: 'Start browsing', tileTitle: 'Music', query: 'laufey' },
      {
        section: 'Discover something new',
        tileTitle: '#avoidant',
        query: 'falling behind',
      },
      {
        section: 'Browse all',
        tileTitle: '2025 in Podcasts',
        query: 'podcasts',
      },
    ])(
      'opens results for the query of a $section card',
      async ({ tileTitle, query }) => {
        await renderApp('/search');
        const tile = await screen.findByRole('button', { name: tileTitle });

        await userEvent.press(tile);

        const searchInput = await screen.findByLabelText('Search query');
        expect(searchInput).toHaveDisplayValue(query);
      },
    );
  });

  describe('camera', () => {
    it('opens a native alert', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp('/search');
      const cameraButton = await screen.findByRole('button', {
        name: 'Search with camera',
      });

      await userEvent.press(cameraButton);

      expect(showAlert).toHaveBeenCalledTimes(1);
    });
  });
});
