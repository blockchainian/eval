import { Alert } from 'react-native';
import { screen } from '@testing-library/react-native';
import {
  disconnectApi,
  reconnectApi,
  setUpMockApi,
} from './support/mock-api-server';
import { setUpNativeDialogs } from './support/native-dialogs';
import { renderApp } from './support/render-app';
import { pressButton } from './support/user-actions';

describe('Search Home', () => {
  setUpMockApi();
  setUpNativeDialogs();

  it('renders the live discover feed', async () => {
    await renderApp('/search');

    expect(
      await screen.findByRole('button', {
        name: 'What do you want to listen to?',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Search' })).toBeOnTheScreen();
    expect(screen.getByText('A')).toBeOnTheScreen();

    for (const sectionHeading of [
      'Start browsing',
      'Discover something new',
      'Browse all',
    ]) {
      expect(screen.getByText(sectionHeading)).toBeOnTheScreen();
    }

    for (const cardTitle of [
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
        screen.getByRole('button', { name: cardTitle }),
      ).toBeOnTheScreen();
    }
  });

  it('opens an empty search from the search bar', async () => {
    await renderApp('/search');

    await pressButton('What do you want to listen to?');

    expect(await screen.findByText('Find something to play')).toBeOnTheScreen();
    expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
  });

  it.each([
    { section: 'Start browsing', cardTitle: 'Podcasts', query: 'podcasts' },
    {
      section: 'Discover something new',
      cardTitle: '#avoidant',
      query: 'falling behind',
    },
    { section: 'Browse all', cardTitle: '2025 in Music', query: 'laufey' },
  ])(
    'searches for "$query" from the $section card "$cardTitle"',
    async ({ cardTitle, query }) => {
      await renderApp('/search');

      await pressButton(cardTitle);

      expect(await screen.findByLabelText('Search query')).toHaveDisplayValue(
        query,
      );
    },
  );

  it('opens the camera alert', async () => {
    await renderApp('/search');

    await pressButton('Open camera');

    expect(jest.mocked(Alert.alert).mock.lastCall?.[0]).toBe('Camera');
  });

  it('recovers from a failed request with "Try again"', async () => {
    await disconnectApi();
    await renderApp('/search');
    const retryButton = await screen.findByRole('button', {
      name: 'Try again',
    });
    expect(retryButton).toBeOnTheScreen();

    reconnectApi();
    await pressButton('Try again');

    expect(
      await screen.findByRole('button', { name: 'Podcasts' }),
    ).toBeOnTheScreen();
  });
});
