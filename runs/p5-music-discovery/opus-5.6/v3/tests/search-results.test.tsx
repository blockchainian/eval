import { screen, waitFor } from '@testing-library/react-native';
import {
  disconnectApi,
  reconnectApi,
  setUpMockApi,
  stallApi,
} from './support/mock-api-server';
import {
  chooseActionSheetOption,
  openActionSheet,
  setUpNativeDialogs,
} from './support/native-dialogs';
import { renderApp } from './support/render-app';
import { enterSearchQuery, pressButton } from './support/user-actions';

const LAUFEY_RESULTS_PATH = '/search/results?q=laufey';

describe('Search Results', () => {
  setUpMockApi();
  setUpNativeDialogs();

  describe('initial render', () => {
    it('renders every live section for the deep-linked query', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);

      expect(
        await screen.findByRole('button', { name: 'Open Laufey profile' }),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue(
        'laufey',
      );
      expect(
        screen.getByRole('button', {
          name: 'Save Laufey at Madison Square Garden, New York to Your Library',
        }),
      ).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();

      for (const resultTitle of [
        'From The Start',
        'A Very Laufey Holiday',
        'Lover Girl',
        'Best Laufey songs',
        'Santa Baby',
      ]) {
        expect(
          screen.getByRole('button', {
            name: `Save ${resultTitle} to Your Library`,
          }),
        ).toBeOnTheScreen();
      }
    });

    it('shows loading instead of an empty state while the request is pending', async () => {
      const stalledApi = await stallApi();

      try {
        await renderApp(LAUFEY_RESULTS_PATH);

        expect(await screen.findByLabelText('Loading')).toBeOnTheScreen();
        expect(screen.queryByText('Find something to play')).toBeNull();
        expect(screen.queryByText(/^No results found/)).toBeNull();
      } finally {
        await screen.unmount();
        await stalledApi.close();
      }
    });
  });

  describe('query input', () => {
    it('searches live as the query changes', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);
      await screen.findByRole('button', { name: 'Open Laufey profile' });

      await enterSearchQuery('falling behind');

      expect(
        await screen.findByRole('button', {
          name: 'Save Falling Behind to Your Library',
        }),
      ).toBeOnTheScreen();
      await waitFor(() => {
        expect(
          screen.queryByRole('button', { name: 'Open Laufey profile' }),
        ).toBeNull();
      });
    });

    it('clears the query back to the empty state', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);

      await pressButton('Clear search');

      expect(
        await screen.findByText('Find something to play'),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
      expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    });

    it('returns to Search Home on Cancel', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);

      await pressButton('Cancel');

      expect(
        await screen.findByRole('button', {
          name: 'What do you want to listen to?',
        }),
      ).toBeOnTheScreen();
    });
  });

  describe('filter chips', () => {
    it.each([
      {
        filterLabel: 'Songs',
        includedButton: 'Save Falling Behind to Your Library',
        excludedButton: 'Save A Very Laufey Holiday to Your Library',
      },
      {
        filterLabel: 'Artists',
        includedButton: 'Open Laufey profile',
        excludedButton: 'Save From The Start to Your Library',
      },
      {
        filterLabel: 'Albums',
        includedButton: 'Save A Very Laufey Holiday to Your Library',
        excludedButton: 'Save From The Start to Your Library',
      },
      {
        filterLabel: 'Playlists',
        includedButton: 'Save Best Laufey songs to Your Library',
        excludedButton: 'Save From The Start to Your Library',
      },
      {
        filterLabel: 'Profiles',
        includedButton: 'Save Laufey Listeners Club to Your Library',
        excludedButton: 'Save From The Start to Your Library',
      },
    ])(
      'narrows results to $filterLabel',
      async ({ filterLabel, includedButton, excludedButton }) => {
        await renderApp(LAUFEY_RESULTS_PATH);
        await screen.findByRole('button', { name: excludedButton });

        await pressButton(filterLabel);

        await waitFor(() => {
          expect(
            screen.queryByRole('button', { name: excludedButton }),
          ).toBeNull();
          expect(
            screen.getByRole('button', { name: includedButton }),
          ).toBeOnTheScreen();
        });
        expect(
          screen.getByRole('button', { name: filterLabel }),
        ).toBeSelected();
      },
    );

    it('resets to all results when the active chip is pressed again', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);
      await pressButton('Albums');
      await waitFor(() => {
        expect(screen.queryByText('Featuring Laufey')).toBeNull();
        expect(
          screen.getByText('A Very Laufey Holiday'),
        ).toBeOnTheScreen();
      });

      await pressButton('Albums');

      expect(await screen.findByText('Featuring Laufey')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Albums' }),
      ).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('explains when nothing matches the query', async () => {
      await renderApp('/search/results?q=zzzz-no-match');

      expect(
        await screen.findByText('No results found for "zzzz-no-match"'),
      ).toBeOnTheScreen();
    });

    it('recovers from a failed request with "Try again"', async () => {
      await disconnectApi();
      await renderApp(LAUFEY_RESULTS_PATH);
      expect(
        await screen.findByText('Unable to load search results'),
      ).toBeOnTheScreen();

      reconnectApi();
      await pressButton('Try again');

      expect(
        await screen.findByRole('button', { name: 'Open Laufey profile' }),
      ).toBeOnTheScreen();
    });
  });

  describe('result overflow menu', () => {
    it('appears only on results that support it', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);

      const actionSheetOptions = await openActionSheet(
        'More options for From The Start',
      );

      expect(actionSheetOptions).toEqual([
        'Save to Library',
        'Go to Artist',
        'Cancel',
      ]);
      expect(
        screen.queryByRole('button', {
          name: 'More options for A Very Laufey Holiday',
        }),
      ).toBeNull();
    });

    it('opens the artist profile from "Go to Artist"', async () => {
      await renderApp(LAUFEY_RESULTS_PATH);

      await chooseActionSheetOption(
        'More options for Lover Girl',
        'Go to Artist',
      );

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });
  });
});
