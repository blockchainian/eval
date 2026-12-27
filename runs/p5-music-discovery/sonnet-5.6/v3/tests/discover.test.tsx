import { fireEvent, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';
import { useMockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

const SEARCH_PLACEHOLDER = 'What do you want to listen to?';

describe('Search home', () => {
  useMockApiServer();

  it('renders the viewer and browse sections from the API', async () => {
    await renderApp('/search');

    expect(await screen.findByText(SEARCH_PLACEHOLDER)).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
    for (const tileTitle of ['Music', 'Music for you', '2025 in Podcasts']) {
      expect(screen.getByText(tileTitle)).toBeTruthy();
    }
  });

  it('opens an empty search from the search bar', async () => {
    const app = await renderApp('/search');
    const searchBar = await screen.findByLabelText(SEARCH_PLACEHOLDER);

    await fireEvent.press(searchBar);

    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams().q).toBeUndefined();
  });

  it('searches for the query of the pressed tile', async () => {
    const app = await renderApp('/search');
    const discoverCard = await screen.findByLabelText('#avoidant');

    await fireEvent.press(discoverCard);

    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams().q).toBe('falling behind');
  });

  it('opens a native alert from the camera button', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderApp('/search');

    await fireEvent.press(
      screen.getByLabelText('Scan a code with the camera'),
    );

    expect(alertSpy).toHaveBeenCalledTimes(1);
  });
});
