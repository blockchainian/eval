import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { findAvailablePort, setupMockApiServer } from './support/mock-api-server';
import { renderRouterApp } from './support/render-router-app';

setupMockApiServer();

describe('Search Results', () => {
  it('renders the artist, event, featuring and catalog sections for a deep link', async () => {
    await renderRouterApp('/search/results?q=laufey');

    expect(await screen.findByLabelText('Open Laufey artist profile')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('laufey').props.autoFocus).toBeFalsy();
    expect(screen.getByText('Event • Madison Square Garden, New York')).toBeOnTheScreen();
    expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
    expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
    expect(screen.getByText('A Very Laufey Holiday')).toBeOnTheScreen();
  });

  describe('query', () => {
    it('updates the results as the user types', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/results');

      await user.type(await screen.findByPlaceholderText('What do you want to listen to?'), 'winter');

      expect(await screen.findByText('Winter Wonderland')).toBeOnTheScreen();
    });

    it('clears the query and its results', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/results?q=laufey');
      await screen.findByText('From The Start');

      await user.press(screen.getByLabelText('Clear search'));

      expect(await screen.findByText('Search for music')).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
    });

    it('returns to Search Home on Cancel', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/results?q=laufey');

      await user.press(await screen.findByText('Cancel'));

      expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      { filter: 'Songs', shown: 'Falling Behind', hidden: 'A Very Laufey Holiday' },
      { filter: 'Artists', shown: 'Artist', hidden: 'From The Start' },
      { filter: 'Albums', shown: 'A Very Laufey Holiday', hidden: 'From The Start' },
      { filter: 'Playlists', shown: 'Best Laufey songs', hidden: 'From The Start' },
      { filter: 'Profiles', shown: 'Laufey Listeners Club', hidden: 'From The Start' },
    ])('shows only matches for $filter', async ({ filter, shown, hidden }) => {
      const user = userEvent.setup();
      await renderRouterApp('/search/results?q=laufey');

      await user.press(await screen.findByRole('button', { name: filter }));

      await waitFor(() => expect(screen.queryByText(hidden)).not.toBeOnTheScreen());
      expect(await screen.findByText(shown)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: filter })).toBeSelected();
    });

    it('returns to all results when the active filter is pressed again', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/results?q=laufey');
      await user.press(await screen.findByRole('button', { name: 'Profiles' }));
      await screen.findByText('Laufey Listeners Club');

      await user.press(screen.getByRole('button', { name: 'Profiles' }));

      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Profiles' })).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('explains that nothing matched', async () => {
      await renderRouterApp('/search/results?q=zzz');

      expect(await screen.findByText('No results found for “zzz”')).toBeOnTheScreen();
    });

    it('recovers from a failed request on retry', async () => {
      const user = userEvent.setup();
      const reachableApiUrl = process.env.EXPO_PUBLIC_API_URL;
      const closedPort = await findAvailablePort();
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${closedPort}`;
      await renderRouterApp('/search/results?q=laufey');
      await screen.findByText('Unable to load search results.', {}, { timeout: 4000 });

      process.env.EXPO_PUBLIC_API_URL = reachableApiUrl;
      await user.press(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
    });
  });
});
