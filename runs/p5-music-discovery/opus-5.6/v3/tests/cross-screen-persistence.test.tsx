import { screen, waitFor } from '@testing-library/react-native';
import type { ArtistProfileResponse } from '@/types/music';
import { readServerState, setUpMockApi } from './support/mock-api-server';
import {
  chooseActionSheetOption,
  openActionSheet,
  setUpNativeDialogs,
} from './support/native-dialogs';
import { renderApp } from './support/render-app';
import { pressButton, pressTab } from './support/user-actions';

const LAUFEY_RESULTS_PATH = '/search/results?q=laufey';

async function expectServerArtist(
  expectArtist: (artist: ArtistProfileResponse) => void,
): Promise<void> {
  await waitFor(async () => {
    const serverArtist = await readServerState<ArtistProfileResponse>(
      '/api/artists/laufey',
    );
    expectArtist(serverArtist);
  });
}

describe('Cross-screen persistence', () => {
  setUpMockApi();
  setUpNativeDialogs();

  it('keeps Follow in sync from Search Results to Artist Profile and back', async () => {
    await renderApp(LAUFEY_RESULTS_PATH);

    // Follow on Search Results.
    await pressButton('Follow Laufey');
    await screen.findByRole('button', { name: 'Following Laufey' });
    await expectServerArtist((artist) => {
      expect(artist.isFollowing).toBe(true);
    });

    // Unfollow from the Artist Profile menu.
    await pressButton('Open Laufey profile');
    await screen.findByText('36.2M monthly listeners');
    expect(
      screen.getByRole('button', { name: 'Following Laufey' }),
    ).toBeOnTheScreen();
    await chooseActionSheetOption('More options for Laufey', 'Unfollow');
    await screen.findByRole('button', { name: 'Follow Laufey' });

    // Search Results reflects the change.
    await pressButton('Go back');
    await screen.findByLabelText('Search query');
    expect(
      await screen.findByRole('button', { name: 'Follow Laufey' }),
    ).toBeOnTheScreen();
    await expectServerArtist((artist) => {
      expect(artist.isFollowing).toBe(false);
    });
  });

  it('shows an event saved on Search Results as saved on the Events tab', async () => {
    const eventName = 'Laufey at Madison Square Garden, New York';
    await renderApp(LAUFEY_RESULTS_PATH);

    await pressButton(`Save ${eventName} to Your Library`);
    await screen.findByRole('button', {
      name: `Remove ${eventName} from Your Library`,
    });
    await pressButton('Open Laufey profile');
    await pressTab('Events');

    expect(
      await screen.findByRole('button', {
        name: `Remove ${eventName} from Your Library`,
      }),
    ).toBeOnTheScreen();
    await expectServerArtist((artist) => {
      expect(artist.events[0].isSaved).toBe(true);
    });
  });

  it('shows a track saved on Artist Profile as saved on Search Results', async () => {
    await renderApp(LAUFEY_RESULTS_PATH);
    await pressButton('Open Laufey profile');
    await screen.findByText('36.2M monthly listeners');

    await chooseActionSheetOption(
      'More options for From The Start',
      'Save to Library',
    );
    await expectServerArtist((artist) => {
      expect(artist.popularTracks[0].isSaved).toBe(true);
    });
    await pressButton('Go back');

    expect(
      await screen.findByRole('button', {
        name: 'Remove From The Start from Your Library',
      }),
    ).toBeOnTheScreen();
  });

  it('removes a track saved on Search Results from the Artist Profile menu', async () => {
    await renderApp(LAUFEY_RESULTS_PATH);
    await pressButton('Save Lover Girl to Your Library');
    await screen.findByRole('button', {
      name: 'Remove Lover Girl from Your Library',
    });
    await pressButton('Open Laufey profile');
    await screen.findByText('36.2M monthly listeners');

    await chooseActionSheetOption(
      'More options for Lover Girl',
      'Remove from Library',
    );

    await waitFor(async () => {
      const actionSheetOptions = await openActionSheet(
        'More options for Lover Girl',
      );
      expect(actionSheetOptions).toEqual(['Save to Library', 'Cancel']);
    });
    await expectServerArtist((artist) => {
      const loverGirl = artist.popularTracks.find(
        (track) => track.id === 'track_lover_girl',
      );
      expect(loverGirl?.isSaved).toBe(false);
    });
  });
});
