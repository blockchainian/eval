import net from 'node:net';
import { ActionSheetIOS } from 'react-native';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useMockApi } from './support/mock-api-process';
import { renderApp } from './support/render-app';

// A port that was just released refuses connections.
function findClosedPort() {
  return new Promise<number>((resolve) => {
    const probe = net.createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

async function openResults(url = '/search/results?q=laufey') {
  const app = await renderApp(url);
  await screen.findByText('From The Start');
  return app;
}

async function pressButton(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

describe('Search results', () => {
  useMockApi();

  describe('live data', () => {
    it('renders the artist, event, featuring playlists and results for the route query', async () => {
      await openResults();

      expect(screen.getByDisplayValue('laufey')).toBeTruthy();
      expect(screen.getByLabelText('Verified artist')).toBeTruthy();
      expect(screen.getByText('Event • Madison Square Garden, New York')).toBeTruthy();
      expect(screen.getByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByText('This Is Laufey')).toBeTruthy();
    });

    it('offers the overflow menu only on results that have one', async () => {
      await openResults();

      expect(screen.getByLabelText('More options for From The Start')).toBeTruthy();
      expect(screen.queryByLabelText('More options for A Very Laufey Holiday')).toBeNull();
    });
  });

  describe('querying', () => {
    it('searches as the user types', async () => {
      await openResults();

      await fireEvent.changeText(screen.getByLabelText('Search'), 'lover');

      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());
      expect(screen.getByText('Lover Girl')).toBeTruthy();
    });

    it('replaces the input when the route query changes while mounted', async () => {
      await openResults();
      const { router } = jest.requireActual('expo-router');

      await act(async () => router.setParams({ q: 'lover' }));

      expect(await screen.findByDisplayValue('lover')).toBeTruthy();
      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());
    });

    it('clears the query into the empty state', async () => {
      await openResults();

      await pressButton('Clear search');

      expect(await screen.findByText('Play what you love')).toBeTruthy();
      expect(screen.queryByText('From The Start')).toBeNull();
    });

    it('auto-focuses the input only without a route query', async () => {
      await renderApp('/search/results');

      expect(screen.getByLabelText('Search').props.autoFocus).toBe(true);
    });

    it('shows a no-results state', async () => {
      await renderApp('/search/results?q=zzzz');

      expect(await screen.findByText('No results for "zzzz"')).toBeTruthy();
    });
  });

  describe('filters', () => {
    it.each([
      { chip: 'Songs', shown: 'Winter Wonderland', hidden: 'A Very Laufey Holiday' },
      { chip: 'Artists', shown: 'Laufey', hidden: 'From The Start' },
      { chip: 'Albums', shown: 'A Very Laufey Holiday', hidden: 'From The Start' },
      { chip: 'Playlists', shown: 'Best Laufey songs', hidden: 'From The Start' },
      { chip: 'Profiles', shown: 'Laufey Listeners Club', hidden: 'From The Start' },
    ])('filters by $chip and resets when tapped again', async ({ chip, shown, hidden }) => {
      await openResults();

      await pressButton(chip);

      await waitFor(() => expect(screen.queryByText(hidden)).toBeNull());
      expect(await screen.findByText(shown)).toBeTruthy();

      await pressButton(chip);

      expect(await screen.findByText('Featuring Laufey')).toBeTruthy();
      expect(screen.getByRole('button', { name: chip, selected: false })).toBeTruthy();
    });
  });

  describe('library actions', () => {
    it('toggles following the artist', async () => {
      await openResults();

      await pressButton('Follow Laufey');
      await screen.findByRole('button', { name: 'Following Laufey' });
      await pressButton('Following Laufey');

      expect(await screen.findByRole('button', { name: 'Follow Laufey' })).toBeTruthy();
    });

    it('toggles saving a result', async () => {
      await openResults();

      await pressButton('Save From The Start');
      await screen.findByRole('button', { name: 'Remove From The Start' });
      await pressButton('Remove From The Start');

      expect(await screen.findByRole('button', { name: 'Save From The Start' })).toBeTruthy();
    });

    it('saves from the overflow action sheet', async () => {
      const showSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation((options, selectOption) => selectOption(0));
      await openResults();

      await pressButton('More options for From The Start');

      expect(showSheet.mock.calls[0][0].options).toEqual([
        'Save to Library',
        'Go to Artist',
        'Cancel',
      ]);
      expect(await screen.findByRole('button', { name: 'Remove From The Start' })).toBeTruthy();
      showSheet.mockRestore();
    });
  });

  describe('navigation', () => {
    it('opens the artist from the top artist row', async () => {
      const app = await openResults();

      await pressButton('Laufey, Artist');

      expect(app.getPathname()).toBe('/search/artist/laufey');
    });

    it('returns to search home on cancel', async () => {
      const app = await openResults();

      await fireEvent.press(screen.getByText('Cancel'));

      expect(app.getPathname()).toBe('/search');
    });
  });

  describe('errors', () => {
    it('shows an error and recovers on retry', async () => {
      const reachableApiUrl = process.env.EXPO_PUBLIC_API_URL;
      process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${await findClosedPort()}`;

      try {
        await renderApp('/search/results?q=laufey');
        await screen.findByText('Something went wrong', {}, { timeout: 4000 });
      } finally {
        process.env.EXPO_PUBLIC_API_URL = reachableApiUrl;
      }
      await pressButton('Retry');

      expect(await screen.findByText('From The Start')).toBeTruthy();
    });
  });
});
