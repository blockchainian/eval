import { Alert } from 'react-native';
import { screen, waitFor } from '@testing-library/react-native';
import type { PlaybackState } from '@/types/music';
import { readServerState, setUpMockApi } from './support/mock-api-server';
import { openActionSheet, setUpNativeDialogs } from './support/native-dialogs';
import { renderApp } from './support/render-app';
import { pressButton, pressTab } from './support/user-actions';

const LAUFEY_PROFILE_PATH = '/search/artist/laufey';
const FROM_THE_START_ROW = '1, From The Start, 937,554,546 plays';
const WINTER_WONDERLAND_ROW = '2, Winter Wonderland, 172,661,391 plays';

async function expectServerPlayback(
  expectedPlayback: Partial<PlaybackState>,
): Promise<void> {
  await waitFor(async () => {
    const serverPlayback = await readServerState<PlaybackState>(
      '/api/playback/state',
    );
    expect(serverPlayback).toMatchObject(expectedPlayback);
  });
}

describe('Artist Profile', () => {
  setUpMockApi();
  setUpNativeDialogs();

  describe('initial render', () => {
    it('renders the live artist header and ranked tracks', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Laufey')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Follow Laufey' }),
      ).toBeOnTheScreen();
      expect(screen.getByText('Popular')).toBeOnTheScreen();

      for (const trackRowLabel of [
        FROM_THE_START_ROW,
        WINTER_WONDERLAND_ROW,
        '3, Lover Girl, Video, 126,318,780 plays',
        '4, Falling Behind, 454,892,464 plays',
        '5, Santa Baby, 68,819,412 plays',
      ]) {
        expect(
          screen.getByRole('button', { name: trackRowLabel }),
        ).toBeOnTheScreen();
      }
    });

    it('shows an error for an unknown artist', async () => {
      await renderApp('/search/artist/unknown-artist');

      expect(
        await screen.findByText('Unable to load artist profile'),
      ).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Try again' }),
      ).toBeOnTheScreen();
    });
  });

  describe('header actions', () => {
    it('previews the artist clip', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      await pressButton('Preview Laufey clip');

      expect(jest.mocked(Alert.alert).mock.lastCall?.[0]).toBe(
        'Behind the Scenes at Studio',
      );
    });

    it('offers to follow the artist from the overflow menu', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      const actionSheetOptions = await openActionSheet(
        'More options for Laufey',
      );

      expect(actionSheetOptions).toEqual(['Follow', 'Cancel']);
    });

    it('returns to Search Home when opened from a deep link', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      await pressButton('Go back');

      expect(
        await screen.findByRole('button', {
          name: 'What do you want to listen to?',
        }),
      ).toBeOnTheScreen();
    });
  });

  describe('content tabs', () => {
    it.each([
      { tabLabel: 'Clips', tabContent: 'Lover Girl Acoustic Preview' },
      { tabLabel: 'Events', tabContent: 'Event • Royal Albert Hall, London' },
      { tabLabel: 'Merch', tabContent: '$34.00' },
    ])('shows live $tabLabel content', async ({ tabLabel, tabContent }) => {
      await renderApp(LAUFEY_PROFILE_PATH);

      await pressTab(tabLabel);

      expect(await screen.findByText(tabContent)).toBeOnTheScreen();
      expect(screen.getByRole('tab', { name: tabLabel })).toBeSelected();
      expect(screen.queryByText('Popular')).toBeNull();
    });

    it('returns to popular tracks on Music', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);
      await pressTab('Merch');

      await pressTab('Music');

      expect(await screen.findByText('Popular')).toBeOnTheScreen();
      expect(screen.getByRole('tab', { name: 'Music' })).toBeSelected();
    });
  });

  describe('playback', () => {
    it('starts the first track with Play and stops it with Pause', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      await pressButton('Play');

      expect(
        await screen.findByRole('button', { name: 'Pause' }),
      ).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: FROM_THE_START_ROW }),
      ).toBeSelected();
      await expectServerPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });

      await pressButton('Pause');

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      await expectServerPlayback({ isPlaying: false });
    });

    it('switches the playing track when another track is pressed', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);
      await pressButton('Play');
      await screen.findByRole('button', { name: 'Pause' });

      await pressButton(WINTER_WONDERLAND_ROW);

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: WINTER_WONDERLAND_ROW }),
        ).toBeSelected();
      });
      expect(
        screen.getByRole('button', { name: FROM_THE_START_ROW }),
      ).not.toBeSelected();
      await expectServerPlayback({
        activeTrackId: 'track_winter_wonderland',
        isPlaying: true,
      });
    });

    it('pauses the playing track when it is pressed again', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);
      await pressButton(WINTER_WONDERLAND_ROW);
      await screen.findByRole('button', { name: 'Pause' });

      await pressButton(WINTER_WONDERLAND_ROW);

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: WINTER_WONDERLAND_ROW }),
      ).not.toBeSelected();
      await expectServerPlayback({ isPlaying: false });
    });

    it('toggles shuffle on and off', async () => {
      await renderApp(LAUFEY_PROFILE_PATH);

      await pressButton('Shuffle');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
      });
      await expectServerPlayback({ shuffleEnabled: true });

      await pressButton('Shuffle');

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: 'Shuffle' }),
        ).not.toBeSelected();
      });
      await expectServerPlayback({ shuffleEnabled: false });
    });
  });
});
