import { ActionSheetIOS, TextInput } from 'react-native';
import {
  fireEvent,
  renderRouter,
  screen,
  waitFor,
} from 'expo-router/testing-library';
import { fetchArtistProfile } from '@/lib/api/client';
import { expectServerState } from './support/expect-server-state';
import { disconnectMockApi, useMockApiServer } from './support/mock-api-server';

const PROMPT_TITLE = 'Start searching';

describe('Search Results screen', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('opening', () => {
    it('renders the catalog for a deep-linked query without opening the keyboard', async () => {
      await openLaufeyResults();

      expect(getSearchInput()).toHaveDisplayValue('laufey');
      expect(getSearchInput().props.autoFocus).toBe(false);
      expect(getTopArtistRow()).toBeOnTheScreen();
      expect(
        screen.getByText('Event • Madison Square Garden, New York'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Featuring Laufey')).toBeOnTheScreen();
      expect(screen.getByText('This Is Laufey')).toBeOnTheScreen();
    });

    it('focuses the input and prompts for a search when the query is empty', async () => {
      await openSearchResults('');

      expect(getSearchInput().props.autoFocus).toBe(true);
      expect(screen.getByText(PROMPT_TITLE)).toBeOnTheScreen();
      expect(await findFilterChip('Songs')).toBeOnTheScreen();
    });

    it('shows progress instead of an empty state during the initial load', async () => {
      await openSearchResults('laufey');

      expect(screen.getByLabelText('Loading search results')).toBeOnTheScreen();
      expect(screen.queryByText(/No results/)).toBeNull();

      await screen.findByText('From The Start');
    });
  });

  describe('search input', () => {
    it('queries the catalog as the user types', async () => {
      await openSearchResults('');

      await fireEvent.changeText(getSearchInput(), 'winter');

      expect(await screen.findByText('Winter Wonderland')).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).toBeNull();
    });

    it('clears the query, hides old results, and focuses the input', async () => {
      const focusInput = jest.spyOn(TextInput.prototype, 'focus');
      await openLaufeyResults();

      await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));

      expect(getSearchInput()).toHaveDisplayValue('');
      expect(focusInput).toHaveBeenCalledTimes(1);
      expect(screen.getByText(PROMPT_TITLE)).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    });

    it('returns to Search Home on Cancel', async () => {
      await openLaufeyResults();

      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen).toHavePathname('/search');
    });
  });

  describe('filter chips', () => {
    it.each([
      ['Songs', 'Winter Wonderland', 'A Very Laufey Holiday'],
      ['Artists', 'Artist', 'From The Start'],
      ['Albums', 'A Very Laufey Holiday', 'From The Start'],
      ['Playlists', 'Best Laufey songs', 'From The Start'],
      ['Profiles', 'Laufey Listeners Club', 'From The Start'],
    ])('shows only matching results for %s', async (label, matchText, excludedText) => {
      await openLaufeyResults();

      await fireEvent.press(await findFilterChip(label));

      await waitFor(() => expect(screen.queryByText(excludedText)).toBeNull());
      expect(screen.getByText(matchText)).toBeOnTheScreen();
      expect(await findFilterChip(label)).toBeSelected();
    });

    it('returns to all results when the active chip is pressed', async () => {
      await openLaufeyResults();
      await fireEvent.press(await findFilterChip('Albums'));
      await waitFor(() => expect(screen.queryByText('From The Start')).toBeNull());

      await fireEvent.press(await findFilterChip('Albums'));

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
      expect(await findFilterChip('Albums')).not.toBeSelected();
    });
  });

  describe('edge states', () => {
    it('names the query when nothing matches', async () => {
      await openSearchResults('zzzz');

      expect(
        await screen.findByText('No results found for “zzzz”'),
      ).toBeOnTheScreen();
    });

    it('recovers from a failed search on retry', async () => {
      const connectedApiUrl = process.env.EXPO_PUBLIC_API_URL;
      disconnectMockApi();
      await openSearchResults('laufey');
      const retryButton = await screen.findByRole(
        'button',
        { name: 'Try again' },
        { timeout: 4000 },
      );

      process.env.EXPO_PUBLIC_API_URL = connectedApiUrl;
      await fireEvent.press(retryButton);

      expect(await screen.findByText('From The Start')).toBeOnTheScreen();
    });
  });

  describe('library and artist actions', () => {
    it('saves a result with its save button', async () => {
      await openLaufeyResults();

      await fireEvent.press(
        screen.getByRole('button', { name: 'Save From The Start to Library' }),
      );

      expect(
        await screen.findByRole('button', {
          name: 'Remove From The Start from Library',
        }),
      ).toBeSelected();
      await expectTrackSavedOnServer('From The Start');
    });

    it('saves a result from its overflow menu', async () => {
      chooseSheetAction('Save to Library');
      await openLaufeyResults();

      await openResultMenu('Lover Girl');

      expect(
        await screen.findByRole('button', {
          name: 'Remove Lover Girl from Library',
        }),
      ).toBeSelected();
      await expectTrackSavedOnServer('Lover Girl');
    });

    it('opens the artist from the overflow menu', async () => {
      chooseSheetAction('Go to Artist');
      await openLaufeyResults();

      await openResultMenu('From The Start');

      expect(screen).toHavePathname('/search/artist/laufey');
    });

    it('opens the artist from the top artist row', async () => {
      await openLaufeyResults();

      await fireEvent.press(getTopArtistRow());

      expect(screen).toHavePathname('/search/artist/laufey');
    });

    it('follows the artist without leaving the screen', async () => {
      await openLaufeyResults();

      await fireEvent.press(screen.getByRole('button', { name: 'Follow Laufey' }));

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
      expect(screen).toHavePathname('/search/results');
      await expectServerState(() => fetchArtistProfile('laufey'), {
        isFollowing: true,
      });
    });

    it('shows a follow made in results on the artist profile', async () => {
      await openLaufeyResults();
      await fireEvent.press(screen.getByRole('button', { name: 'Follow Laufey' }));
      await screen.findByRole('button', { name: 'Unfollow Laufey' });

      await fireEvent.press(getTopArtistRow());

      expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
    });
  });
});

async function openSearchResults(query: string) {
  await renderRouter('./src/app', {
    initialUrl: `/search/results?q=${encodeURIComponent(query)}`,
  });
}

async function openLaufeyResults() {
  await openSearchResults('laufey');
  await screen.findByText('From The Start');
}

async function openResultMenu(resultTitle: string) {
  await fireEvent.press(
    screen.getByRole('button', { name: `More options for ${resultTitle}` }),
  );
}

function chooseSheetAction(actionLabel: string) {
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(({ options }, onSelect) =>
      onSelect(options.indexOf(actionLabel)),
    );
}

function getSearchInput() {
  return screen.getByLabelText('Search music');
}

function getTopArtistRow() {
  return screen.getByRole('button', { name: 'Laufey, verified, Artist' });
}

function findFilterChip(label: string) {
  return screen.findByRole('button', { name: label });
}

function expectTrackSavedOnServer(trackTitle: string): Promise<void> {
  const savedTrack = { title: trackTitle, isSaved: true };
  return expectServerState(() => fetchArtistProfile('laufey'), {
    popularTracks: expect.arrayContaining([expect.objectContaining(savedTrack)]),
  });
}
