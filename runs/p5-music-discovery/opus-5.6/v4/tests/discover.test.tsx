import { screen, userEvent } from '@testing-library/react-native';
import { setupMockApiServer } from './support/mock-api-server';
import { renderRouterApp } from './support/render-router-app';
import type { DiscoverPayload } from '@/types/music';

const mockApi = setupMockApiServer();

describe('Search Home', () => {
  it('renders the viewer, the search bar and every tile from the API', async () => {
    const discover = await mockApi.fetchJson<DiscoverPayload>('/api/discover');

    await renderRouterApp('/search');

    expect(await screen.findByLabelText(discover.searchPlaceholder)).toBeOnTheScreen();
    expect(screen.getByText(discover.viewer.initial)).toBeOnTheScreen();

    const tiles = [
      ...discover.startBrowsing,
      ...discover.discoverSomethingNew,
      ...discover.browseAll,
    ];
    for (const tile of tiles) {
      expect(screen.getByRole('button', { name: tile.title })).toBeOnTheScreen();
    }
  });

  it('opens an empty, focused search from the search bar', async () => {
    const user = userEvent.setup();
    await renderRouterApp('/search');

    await user.press(await screen.findByRole('search'));

    const searchInput = await screen.findByPlaceholderText('What do you want to listen to?');
    expect(searchInput).toHaveDisplayValue('');
    expect(searchInput.props.autoFocus).toBe(true);
  });

  it('searches for the query of the pressed card', async () => {
    const user = userEvent.setup();
    await renderRouterApp('/search');

    await user.press(await screen.findByRole('button', { name: '#sad girl' }));

    expect(await screen.findByDisplayValue('lover girl')).toBeOnTheScreen();
    expect(await screen.findByText('Lover Girl')).toBeOnTheScreen();
  });
});
