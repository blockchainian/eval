import { ActionSheetIOS } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { disconnectMockApi, useMockApiServer } from './support/mock-api-server';

const SEARCH_PLACEHOLDER = 'What do you want to listen to?';

describe('Search Home', () => {
  useMockApiServer();

  describe('content', () => {
    it('renders the live discover payload', async () => {
      await openSearchHome();

      expect(
        await screen.findByRole('button', { name: SEARCH_PLACEHOLDER }),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText("Alex's profile picture")).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Audiobooks' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: '#sad girl' })).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: '2025 in Podcasts' }),
      ).toBeOnTheScreen();
    });

    it('recovers from a failed load when retried', async () => {
      const connectedApiUrl = process.env.EXPO_PUBLIC_API_URL;
      disconnectMockApi();
      await openSearchHome();
      const retryButton = await screen.findByRole(
        'button',
        { name: 'Try again' },
        { timeout: 4000 },
      );

      process.env.EXPO_PUBLIC_API_URL = connectedApiUrl;
      await fireEvent.press(retryButton);

      expect(
        await screen.findByRole('button', { name: SEARCH_PLACEHOLDER }),
      ).toBeOnTheScreen();
    });
  });

  describe('navigation', () => {
    it('opens empty search results from the search bar', async () => {
      await openSearchHome();

      await pressButton(SEARCH_PLACEHOLDER);

      expect(screen).toHavePathname('/search/results');
      expect(screen).toHaveSearchParams({});
    });

    it.each([
      { cardKind: 'browse', title: 'Podcasts', query: 'podcasts' },
      { cardKind: 'discover', title: 'Music for you', query: 'laufey' },
    ])(
      'opens search results for the query of a $cardKind card',
      async ({ title, query }) => {
        await openSearchHome();

        await pressButton(title);

        expect(screen).toHavePathname('/search/results');
        expect(screen).toHaveSearchParams({ q: query });
      },
    );
  });

  describe('camera', () => {
    it('opens a native sheet', async () => {
      const showSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation(() => {});
      await openSearchHome();

      await pressButton('Search with camera');

      expect(showSheet).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Search with camera' }),
        expect.any(Function),
      );
      showSheet.mockRestore();
    });
  });
});

async function openSearchHome(): Promise<void> {
  await renderRouter('./src/app', { initialUrl: '/search' });
}

async function pressButton(name: string): Promise<void> {
  const button = await screen.findByRole('button', { name });
  await fireEvent.press(button);
}
