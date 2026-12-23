import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { spyOnActionSheet } from './support/action-sheet';
import { findAvailablePort, useMockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';
import { startUnresponsiveServer } from './support/unresponsive-server';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';

async function pointAppAtUnreachableServer(): Promise<void> {
  const closedPort = await findAvailablePort();
  process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${closedPort}`;
}

describe('Search results', () => {
  const server = useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('content', () => {
    it('renders the artist, event, featuring and catalog results for a deep link', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      expect(
        await screen.findByRole('button', { name: 'Open artist Laufey' }),
      ).toBeOnTheScreen();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('From The Start')).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue(
        'laufey',
      );
    });
  });

  describe('query', () => {
    it('searches live as the user types', async () => {
      await renderApp('/search/results');
      const searchInput = await screen.findByLabelText('Search query');

      await userEvent.type(searchInput, 'winter');

      expect(await screen.findByText('Winter Wonderland')).toBeOnTheScreen();
    });

    it('clears the query', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      const clearButton = await screen.findByRole('button', {
        name: 'Clear search',
      });

      await userEvent.press(clearButton);

      expect(await screen.findByText('Find what you love')).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
      expect(
        screen.queryByRole('button', { name: 'Clear search' }),
      ).not.toBeOnTheScreen();
    });

    it('returns to search home on cancel', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      const cancelButton = await screen.findByRole('button', {
        name: 'Cancel',
      });

      await userEvent.press(cancelButton);

      expect(
        await screen.findByRole('header', { name: 'Start browsing' }),
      ).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      {
        filter: 'Songs',
        shown: 'Winter Wonderland',
        hidden: 'A Very Laufey Holiday',
      },
      { filter: 'Artists', shown: 'Artist', hidden: 'From The Start' },
      {
        filter: 'Albums',
        shown: 'A Very Laufey Holiday',
        hidden: 'From The Start',
      },
      {
        filter: 'Playlists',
        shown: 'Best Laufey songs',
        hidden: 'From The Start',
      },
      {
        filter: 'Profiles',
        shown: 'Laufey Listeners Club',
        hidden: 'From The Start',
      },
    ])('narrows results to $filter', async ({ filter, shown, hidden }) => {
      await renderApp(LAUFEY_RESULTS_URL);
      const chip = await screen.findByRole('button', { name: filter });

      await userEvent.press(chip);

      await waitFor(() => {
        expect(screen.getByText(shown)).toBeOnTheScreen();
        expect(screen.queryByText(hidden)).not.toBeOnTheScreen();
      });
      expect(screen.getByRole('button', { name: filter })).toBeSelected();
    });

    it('returns to all results when the active chip is tapped', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await userEvent.press(
        await screen.findByRole('button', { name: 'Albums' }),
      );
      await waitFor(() => {
        expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      });

      await userEvent.press(screen.getByRole('button', { name: 'Albums' }));

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Albums' })).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('names the query when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for "zzzz"'),
      ).toBeOnTheScreen();
    });

    it('shows only the loading state while the first search is pending', async () => {
      const unresponsiveServer = await startUnresponsiveServer();
      process.env.EXPO_PUBLIC_API_URL = unresponsiveServer.baseUrl;

      try {
        await renderApp(LAUFEY_RESULTS_URL);

        expect(await screen.findByLabelText('Loading')).toBeOnTheScreen();
        expect(screen.queryByText(/No results found/)).not.toBeOnTheScreen();
        expect(screen.queryByText('Find what you love')).not.toBeOnTheScreen();
      } finally {
        await screen.unmount();
        await unresponsiveServer.close();
      }
    });

    it('recovers from an unreachable server on retry', async () => {
      await pointAppAtUnreachableServer();
      await renderApp(LAUFEY_RESULTS_URL);
      expect(await screen.findByText('Something went wrong')).toBeOnTheScreen();

      process.env.EXPO_PUBLIC_API_URL = server.baseUrl;
      await userEvent.press(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
      expect(screen.queryByText('Something went wrong')).not.toBeOnTheScreen();
    });

    it('rolls back a follow that cannot reach the server', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp(LAUFEY_RESULTS_URL);
      const followButton = await screen.findByRole('button', {
        name: 'Follow Laufey',
      });

      await pointAppAtUnreachableServer();
      await userEvent.press(followButton);

      await waitFor(() => {
        expect(showAlert).toHaveBeenCalledTimes(1);
      });
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).not.toBeSelected();
    });
  });

  describe('song overflow menu', () => {
    it('saves the song', async () => {
      const actionSheet = spyOnActionSheet();
      await renderApp(LAUFEY_RESULTS_URL);
      await userEvent.press(
        await screen.findByRole('button', {
          name: 'More options for Lover Girl',
        }),
      );
      expect(actionSheet.readOptions()).toEqual([
        'Save to Library',
        'Go to Artist',
        'Cancel',
      ]);

      await actionSheet.choose('Save to Library');

      expect(
        await screen.findByRole('button', {
          name: 'Remove Lover Girl from Library',
        }),
      ).toBeSelected();
    });

    it('opens the artist', async () => {
      const actionSheet = spyOnActionSheet();
      await renderApp(LAUFEY_RESULTS_URL);
      await userEvent.press(
        await screen.findByRole('button', {
          name: 'More options for Lover Girl',
        }),
      );

      await actionSheet.choose('Go to Artist');

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });
  });
});
