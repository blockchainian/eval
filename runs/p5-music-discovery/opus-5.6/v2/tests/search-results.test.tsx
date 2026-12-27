import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pressButton, selectActionSheetOption } from './support/interactions';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { openApp } from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';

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

describe('Search results', () => {
  describe('query', () => {
    it('renders every result section for a deep-linked query', async () => {
      await openApp(LAUFEY_RESULTS_URL);

      expect(
        await screen.findByRole('button', { name: 'Open Laufey artist page' }),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('laufey');
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
      expect(screen.getByText('From The Start')).toBeOnTheScreen();
    });

    it('searches as the user types', async () => {
      await openApp('/search/results');
      const searchInput = await screen.findByLabelText('Search query');

      await fireEvent.changeText(searchInput, 'falling behind');

      expect(await screen.findByText('Falling Behind')).toBeOnTheScreen();
    });

    it('shows a no-results message naming the query', async () => {
      await openApp('/search/results?q=zzzz');

      expect(
        await screen.findByText('No results found for "zzzz"'),
      ).toBeOnTheScreen();
    });

    it('returns to the empty search when cleared', async () => {
      await openApp(LAUFEY_RESULTS_URL);
      await screen.findByText('From The Start');

      await pressButton('Clear search');

      expect(
        await screen.findByText('Search for something to play'),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Search query')).toHaveDisplayValue('');
    });

    it('recovers from a failed search with Try again', async () => {
      await mockApi.disconnect();
      await openApp(LAUFEY_RESULTS_URL);
      await screen.findByText("Couldn't load search results");
      mockApi.reconnect();

      await pressButton('Try again');

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
    });
  });

  describe('filters', () => {
    it.each([
      {
        filter: 'Songs',
        matchingText: 'Winter Wonderland',
        excludedText: 'A Very Laufey Holiday',
      },
      {
        filter: 'Artists',
        matchingText: 'Artist',
        excludedText: 'From The Start',
      },
      {
        filter: 'Albums',
        matchingText: 'A Very Laufey Holiday',
        excludedText: 'From The Start',
      },
      {
        filter: 'Playlists',
        matchingText: 'Best Laufey songs',
        excludedText: 'From The Start',
      },
      {
        filter: 'Profiles',
        matchingText: 'Laufey Listeners Club',
        excludedText: 'From The Start',
      },
    ])(
      'narrows results to $filter',
      async ({ filter, matchingText, excludedText }) => {
        await openApp(LAUFEY_RESULTS_URL);
        const excludedResult = await screen.findByText(excludedText);

        await pressButton(filter);
        await waitFor(() => {
          expect(excludedResult).not.toBeOnTheScreen();
        });

        expect(screen.getByText(matchingText)).toBeOnTheScreen();
        expect(
          screen.getByRole('button', { name: filter, selected: true }),
        ).toBeOnTheScreen();
      },
    );

    it('returns to all results when the active filter is tapped again', async () => {
      await openApp(LAUFEY_RESULTS_URL);
      await pressButton('Profiles');
      await screen.findByText('Laufey Listeners Club');

      await pressButton('Profiles');

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Profiles', selected: false }),
      ).toBeOnTheScreen();
    });
  });

  describe('navigation', () => {
    it('returns to Search home from Cancel', async () => {
      const app = await openApp(LAUFEY_RESULTS_URL);

      await pressButton('Cancel');

      expect(
        await screen.findByRole('button', { name: 'What do you want to listen to?' }),
      ).toBeOnTheScreen();
      expect(app.getPathname()).toBe('/search');
    });

    it('opens the artist from a result menu', async () => {
      selectActionSheetOption('Go to Artist');
      const app = await openApp(LAUFEY_RESULTS_URL);

      await pressButton('More options for From The Start');

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
      expect(app.getPathname()).toBe('/search/artist/laufey');
    });
  });
});
