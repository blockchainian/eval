import { fireEvent, screen } from '@testing-library/react-native';
import { fetchArtistProfile, fetchDiscover } from '@/lib/api/client';
import { renderApp } from './support/app';
import { useTestServer } from './support/server';

describe('Music discovery', () => {
  useTestServer();

  describe('Live content and navigation', () => {
    it('opens a discovery card, visits the top artist and returns to the search', async () => {
      const [home, artist] = await Promise.all([
        fetchDiscover(),
        fetchArtistProfile('laufey'),
      ]);
      const app = await renderApp();
      expect(await screen.findByTestId('search-bar')).toHaveTextContent(home.searchPlaceholder);
      expect(screen.getByRole('header', { name: 'Search' })).toBeTruthy();
      expect(screen.getByText('Start browsing')).toBeTruthy();
      expect(screen.getByText('Discover something new')).toBeTruthy();
      expect(screen.getByText('Browse all')).toBeTruthy();
      for (const tile of [...home.startBrowsing, ...home.browseAll]) {
        expect(screen.getByTestId(`browse-tile-${tile.id}`)).toHaveTextContent(tile.title);
      }

      const card = home.discoverSomethingNew[0];
      const link = screen.getByTestId(`discover-card-${card.id}`);
      expect(link).toHaveTextContent(card.title);
      await fireEvent.press(link);
      const row = await screen.findByTestId('top-artist-row');
      expect(screen.getByTestId('search-input')).toHaveDisplayValue(card.query);
      expect(row).toHaveTextContent(artist.name, { exact: false });
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();

      await fireEvent.press(row);
      expect(await screen.findByText(artist.monthlyListenersLabel)).toBeTruthy();
      expect(app.getPathname()).toBe('/search/artist/laufey');
      expect(screen.getByText(artist.name)).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      for (const track of artist.popularTracks) {
        const item = screen.getByTestId(`track-${track.id}`);
        expect(item).toHaveTextContent(track.title, { exact: false });
        expect(item).toHaveTextContent(track.playCountDisplay, { exact: false });
      }

      await fireEvent.press(screen.getByTestId('back-button'));
      expect(await screen.findByTestId('top-artist-row')).toBeTruthy();
      expect(app.getPathname()).toBe('/search/results');
      await fireEvent.press(screen.getByTestId('search-cancel'));
      expect(await screen.findByTestId('search-bar')).toBeTruthy();
      expect(app.getPathname()).toBe('/search');
    });
  });
});
