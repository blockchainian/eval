import {
  fireEvent,
  screen,
  waitFor,
  within,
} from 'expo-router/testing-library';
import { useMockApiServer } from './support/mock-api-server';
import { captureActionSheets, renderApp } from './support/render-app';

const RESULTS_URL = '/search/results?q=laufey';

describe('Search results', () => {
  useMockApiServer();

  describe('searching', () => {
    it('renders the live results for the deep-linked query', async () => {
      await renderApp(RESULTS_URL);

      expect(
        await screen.findByText('Featuring Laufey'),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search').props.value).toBe('laufey');
      expect(screen.getByTestId('top-artist')).toBeOnTheScreen();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeOnTheScreen();
      expect(screen.getByText('A Very Laufey Holiday')).toBeOnTheScreen();
    });

    it('queries the API as the user types', async () => {
      await renderApp('/search/results');

      await fireEvent.changeText(screen.getByLabelText('Search'), 'lover');

      expect(await screen.findByText('Lover Girl')).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
    });

    it('clears the query and its results', async () => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByLabelText('Clear search'));

      await waitFor(() => {
        expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      });
      expect(screen.getByLabelText('Search').props.value).toBe('');
      expect(screen.queryByText(/No results/)).not.toBeOnTheScreen();
    });

    it('returns to Search home on Cancel', async () => {
      const app = await renderApp(RESULTS_URL);

      await fireEvent.press(screen.getByLabelText('Cancel'));

      expect(app.getPathname()).toBe('/search');
    });
  });

  describe('filters', () => {
    it.each([
      ['Songs', 'From The Start', 'A Very Laufey Holiday'],
      ['Albums', 'A Very Laufey Holiday', 'From The Start'],
      ['Playlists', 'Best Laufey songs', 'From The Start'],
    ])('narrows results to %s', async (label, shownTitle, hiddenTitle) => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByText(label));

      await waitFor(() => {
        expect(screen.queryByText(hiddenTitle)).not.toBeOnTheScreen();
      });
      expect(screen.getByText(shownTitle)).toBeOnTheScreen();
    });

    it('shows only the artist under Artists', async () => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByText('Artists'));

      await waitFor(() => {
        expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      });
      expect(screen.getByTestId('top-artist')).toBeOnTheScreen();
    });

    it('shows profiles only under Profiles', async () => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByText('Profiles'));

      await waitFor(() => {
        expect(screen.queryByTestId('top-artist')).not.toBeOnTheScreen();
        expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      });
      expect(screen.getAllByTestId(/^result-/).length).toBeGreaterThan(0);
    });

    it('resets to all results when the active chip is tapped again', async () => {
      await renderApp(RESULTS_URL);
      await fireEvent.press(await screen.findByText('Albums'));
      await waitFor(() => {
        expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      });

      await fireEvent.press(screen.getByTestId('filter-albums'));

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
    });
  });

  describe('edge states', () => {
    it('says so when nothing matches', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeOnTheScreen();
    });

    it('reports a failed request', async () => {
      const workingApiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `${workingApiUrl}/missing`;

      await renderApp(RESULTS_URL);

      const errorMessage = await screen.findByText(
        'Couldn’t load search results.',
        {},
        { timeout: 5000 },
      );
      expect(errorMessage).toBeOnTheScreen();

      process.env.EXPO_PUBLIC_API_URL = workingApiUrl;
    });
  });

  describe('actions', () => {
    it('toggles Follow', async () => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByLabelText('Follow Laufey'));

      expect(
        await screen.findByLabelText('Following Laufey'),
      ).toBeOnTheScreen();
    });

    it('toggles the saved state of a result', async () => {
      await renderApp(RESULTS_URL);

      await fireEvent.press(
        await screen.findByLabelText('Save From The Start to Library'),
      );

      expect(
        await screen.findByLabelText('Remove From The Start from Library'),
      ).toBeOnTheScreen();
    });

    it('saves and opens the artist from the row menu', async () => {
      const actionSheets = captureActionSheets();
      const app = await renderApp(RESULTS_URL);
      const songRow = await screen.findByTestId('result-track_lover_girl');
      const menuButton = within(songRow).getByLabelText(
        'More options for Lover Girl',
      );

      await fireEvent.press(menuButton);
      await actionSheets.chooseOption('Save to Library');

      expect(
        await screen.findByLabelText('Remove Lover Girl from Library'),
      ).toBeOnTheScreen();

      await fireEvent.press(menuButton);
      await actionSheets.chooseOption('Go to Artist');

      expect(app.getPathname()).toBe('/search/artist/laufey');
    });

    it('opens the artist from the top artist row', async () => {
      const app = await renderApp(RESULTS_URL);

      await fireEvent.press(await screen.findByTestId('top-artist'));

      expect(app.getPathname()).toBe('/search/artist/laufey');
    });
  });
});
