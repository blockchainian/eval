import { ActionSheetIOS } from 'react-native';
import { fireEvent, screen, testRouter, waitFor } from 'expo-router/testing-library';
import type { ArtistProfileResponse } from '@/types/music';
import { setupMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

const api = setupMockApi();

function waitForArtist(predicate: (artist: ArtistProfileResponse) => boolean) {
  return api.until<ArtistProfileResponse>('/api/artists/laufey', predicate);
}

async function openResultsThenArtist(): Promise<void> {
  await renderApp('/search');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Music' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Music' }));
  await waitFor(() => expect(screen.getByText('Featuring Laufey')).toBeTruthy());
}

async function goToArtist(): Promise<void> {
  await fireEvent.press(screen.getByRole('button', { name: 'Laufey, verified, Artist' }));
  await waitFor(() => expect(screen).toHavePathname('/search/artist/laufey'));
  await waitFor(() => expect(screen.getByText('36.2M monthly listeners')).toBeTruthy());
}

/** Picks the named option the next time a native action sheet opens. */
function chooseActionSheetOption(label: string): { options: () => string[] } {
  let shown: string[] = [];
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementationOnce((config, callback) => {
      shown = config.options;
      callback(config.options.indexOf(label));
    });

  return { options: () => shown };
}

describe('Cross-screen persistence', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('syncs Follow between Search Results and Artist Profile', async () => {
    await openResultsThenArtist();

    await fireEvent.press(screen.getByRole('button', { name: 'Follow' }));
    await waitForArtist((artist) => artist.isFollowing === true);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Following', selected: true })).toBeTruthy(),
    );

    await goToArtist();
    expect(screen.getByRole('button', { name: 'Following', selected: true })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Following' }));
    await waitForArtist((artist) => artist.isFollowing === false);

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => {
      expect(screen).toHavePathname('/search/results');
      expect(screen.getByRole('button', { name: 'Follow', selected: false })).toBeTruthy();
    });
  });

  it('syncs saved tracks between the result row and the track menu', async () => {
    await openResultsThenArtist();

    await fireEvent.press(screen.getByRole('button', { name: 'Save From The Start to Library' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove From The Start from Library' })).toBeTruthy(),
    );

    await goToArtist();
    const menu = chooseActionSheetOption('Remove from Library');
    await fireEvent.press(screen.getByRole('button', { name: 'More options for From The Start' }));

    expect(menu.options()).toEqual(['Remove from Library', 'Cancel']);
    await waitForArtist((artist) => artist.popularTracks[0].isSaved === false);

    await testRouter.back();
    await waitFor(() => {
      expect(screen).toHavePathname('/search/results');
      expect(screen.getByRole('button', { name: 'Save From The Start to Library' })).toBeTruthy();
    });
  });

  it('syncs saved events from Search Results to the Events tab', async () => {
    await openResultsThenArtist();

    await fireEvent.press(screen.getByRole('button', { name: 'Save Laufey Dec 12 to Library' }));
    await waitForArtist((artist) => artist.events[0].isSaved === true);

    await goToArtist();
    await fireEvent.press(screen.getByRole('button', { name: 'Events' }));

    expect(screen.getByRole('button', { name: 'Remove Laufey Dec 12 from Library' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save Laufey Dec 18 to Library' })).toBeTruthy();
  });

  it('saves from the result overflow menu and opens the artist from it', async () => {
    await openResultsThenArtist();

    const saveMenu = chooseActionSheetOption('Save to Library');
    await fireEvent.press(screen.getByRole('button', { name: 'More options for Lover Girl' }));

    expect(saveMenu.options()).toEqual(['Save to Library', 'Go to Artist', 'Cancel']);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove Lover Girl from Library' })).toBeTruthy(),
    );

    chooseActionSheetOption('Go to Artist');
    await fireEvent.press(screen.getByRole('button', { name: 'More options for Lover Girl' }));

    await waitFor(() => expect(screen).toHavePathname('/search/artist/laufey'));
    await waitForArtist((artist) => artist.popularTracks[2].isSaved === true);
  });
});
