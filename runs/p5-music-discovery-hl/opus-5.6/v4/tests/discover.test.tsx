import { fireEvent, screen } from '@testing-library/react-native';
import { setUpMockApi } from './support/mock-api';
import { watchAlerts } from './support/native-ui';
import { findOnTopScreen, getOnTopScreen, renderApp } from './support/render-app';

describe('Search Home', () => {
  setUpMockApi();

  it('shows the viewer, browse tiles and discover cards from the API', async () => {
    await renderApp('/search');

    expect(await screen.findByText('What do you want to listen to?')).toBeOnTheScreen();
    expect(screen.getByText('A')).toBeOnTheScreen();

    for (const title of ['Music', 'Podcasts', 'Audiobooks', 'Live Events']) {
      expect(screen.getByText(title)).toBeOnTheScreen();
    }
    for (const title of ['Music for you', '#avoidant', '#sad girl']) {
      expect(screen.getByText(title)).toBeOnTheScreen();
    }
    for (const title of ['2025 in Music', '2025 in Podcasts']) {
      expect(screen.getByText(title)).toBeOnTheScreen();
    }
  });

  it('opens an empty, focused search from the search bar', async () => {
    await renderApp('/search');

    await fireEvent.press(await screen.findByTestId('search-bar'));

    const searchInput = await findOnTopScreen('search-input');
    expect(screen).toHavePathname('/search/results');
    expect(searchInput).toHaveDisplayValue('');
    expect(searchInput.props.autoFocus).toBe(true);
    expect(await screen.findByText('Play what you love')).toBeOnTheScreen();
  });

  it.each([
    { cardId: 'browse-tile-cat_music', query: 'laufey', resultId: 'track_from_the_start' },
    { cardId: 'discover-card-disc_avoidant', query: 'falling behind', resultId: 'track_falling_behind' },
  ])('searches for "$query" from $cardId', async ({ cardId, query, resultId }) => {
    await renderApp('/search');

    await fireEvent.press(await screen.findByTestId(cardId));

    expect(await screen.findByTestId(`result-${resultId}`)).toBeOnTheScreen();
    expect(screen).toHavePathname('/search/results');
    expect(getOnTopScreen('search-input')).toHaveDisplayValue(query);
  });

  it('opens a native alert from the camera button', async () => {
    const showAlert = watchAlerts();
    await renderApp('/search');

    await fireEvent.press(await screen.findByTestId('camera-button'));

    expect(showAlert).toHaveBeenCalledTimes(1);
  });
});
