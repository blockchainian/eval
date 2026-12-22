import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import type { DiscoverPayload } from '@/types/music';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { getSearchInput, renderApp } from './support/render-app';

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

  describe('initial render', () => {
    it('renders every section from the discover payload', async () => {
      const discover = await mockApi.readJson<DiscoverPayload>('/api/discover');
      const cardTitles = [
        ...discover.startBrowsing,
        ...discover.discoverSomethingNew,
        ...discover.browseAll,
      ].map((card) => card.title);

      await renderApp('/search');

      expect(await screen.findByText(discover.searchPlaceholder)).toBeTruthy();
      expect(screen.getByText(discover.viewer.initial)).toBeTruthy();
      for (const cardTitle of cardTitles) {
        expect(screen.getByText(cardTitle)).toBeTruthy();
      }
    });

    it('fills the avatar and tiles with colors from the API', async () => {
      const discover = await mockApi.readJson<DiscoverPayload>('/api/discover');
      const [firstTile] = discover.startBrowsing;

      await renderApp('/search');

      const tile = await screen.findByRole('button', { name: firstTile.title });
      expect(tile).toHaveStyle({ backgroundColor: firstTile.backgroundColor });
      expect(screen.getByLabelText(discover.viewer.displayName)).toHaveStyle({
        backgroundColor: discover.viewer.avatarBgColor,
      });
    });
  });

  describe('navigation', () => {
    it('opens an empty, focused search from the search bar', async () => {
      await renderApp('/search');

      await fireEvent.press(
        await screen.findByText('What do you want to listen to?'),
      );

      expect(await screen.findByText('Find something to play')).toBeTruthy();
      expect(getSearchInput()).toHaveProp('value', '');
      expect(getSearchInput()).toHaveProp('autoFocus', true);
    });

    it.each([
      ['Start browsing', 'Music', 'laufey'],
      ['Discover something new', '#sad girl', 'lover girl'],
      ['Browse all', '2025 in Podcasts', 'podcasts'],
    ])('searches the card query from %s', async (_section, cardTitle, query) => {
      await renderApp('/search');

      await fireEvent.press(await screen.findByText(cardTitle));

      expect(await screen.findByTestId('search-input')).toHaveProp(
        'value',
        query,
      );
    });
  });

  it('opens a native notice from the camera button', async () => {
    const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderApp('/search');

    await fireEvent.press(screen.getByRole('button', { name: 'Open camera' }));

    expect(showAlert).toHaveBeenCalledTimes(1);
  });
});
