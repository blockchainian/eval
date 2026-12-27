import { fireEvent, screen } from '@testing-library/react-native';
import { useMockApiServer } from './support/mock-api';
import { renderApp } from './support/render-app';

describe('Search home', () => {
  useMockApiServer();

  it('renders the live discover feed', async () => {
    await renderApp('/search');

    expect(
      await screen.findByText('What do you want to listen to?'),
    ).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Audiobooks' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '#sad girl' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '2025 in Podcasts' }),
    ).toBeTruthy();
  });

  it('opens an empty search from the search bar', async () => {
    const app = await renderApp('/search');
    const searchBar = await screen.findByRole('search', {
      name: 'What do you want to listen to?',
    });

    await fireEvent.press(searchBar);

    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams().q).toBeUndefined();
  });

  it.each([
    ['Audiobooks', 'audiobooks'],
    ['#avoidant', 'falling behind'],
    ['2025 in Music', 'laufey'],
  ])('searches the query of the %s card', async (cardTitle, searchQuery) => {
    const app = await renderApp('/search');
    const card = await screen.findByRole('button', { name: cardTitle });

    await fireEvent.press(card);

    expect(app.getPathname()).toBe('/search/results');
    expect(app.getSearchParams().q).toBe(searchQuery);
  });
});
