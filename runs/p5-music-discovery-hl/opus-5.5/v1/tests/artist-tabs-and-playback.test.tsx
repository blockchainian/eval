import { Alert } from 'react-native';
import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import type { PlaybackState } from '@/types/music';
import { startMockApi, type MockApi } from './support/mock-api';
import { expectChecked, renderSearchApp, settleSearchApp } from './support/render-search-app';

const ARTIST_URL = '/search/artist/laufey';

function rowIds(prefix: string): string[] {
  return screen.queryAllByTestId(new RegExp(`^${prefix}-`)).map((row) => String(row.props.testID));
}

describe('Artist tabs and playback', () => {
  let api: MockApi;

  async function expectServerPlayback(expected: PlaybackState): Promise<void> {
    await api.expectEventually<PlaybackState>('/api/playback/state', (playback) =>
      expect(playback).toEqual(expected),
    );
  }

  beforeAll(async () => {
    api = await startMockApi();
  });

  afterAll(async () => {
    await api.stop();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(async () => {
    await settleSearchApp();
    jest.restoreAllMocks();
  });

  describe('tabs', () => {
    it('switches between Music, Clips, Events and Merch content', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderSearchApp(ARTIST_URL);
      await screen.findByText('Popular');
      expect(rowIds('track-row')).toHaveLength(5);

      await fireEvent.press(screen.getByTestId('artist-tab-clips'));
      expect(screen.getByTestId('artist-tab-clips')).toBeSelected();
      expect(screen.getByTestId('artist-tab-music')).not.toBeSelected();
      expect(screen.getByRole('header', { name: 'Clips' })).toBeOnTheScreen();
      expect(rowIds('track-row')).toEqual([]);
      expect(rowIds('clip-row')).toEqual(['clip-row-clip_laufey_backstage', 'clip-row-clip_laufey_lover_girl_preview']);
      await fireEvent.press(screen.getByTestId('clip-row-clip_laufey_backstage'));
      expect(alert).toHaveBeenLastCalledWith(
        'Behind the Scenes at Studio',
        expect.stringContaining('Laufey'),
        expect.any(Array),
      );

      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      expect(screen.getByTestId('artist-tab-events')).toBeSelected();
      expect(screen.getByText('Upcoming events')).toBeOnTheScreen();
      expect(rowIds('clip-row')).toEqual([]);
      expect(rowIds('event-row')).toEqual([
        'event-row-event_laufey_msg_dec12',
        'event-row-event_laufey_royal_albert_dec18',
      ]);
      expect(within(screen.getByTestId('event-row-event_laufey_royal_albert_dec18')).getByLabelText('Dec 18')).toBeOnTheScreen();

      await fireEvent.press(screen.getByTestId('artist-tab-merch'));
      expect(screen.getByTestId('artist-tab-merch')).toBeSelected();
      expect(rowIds('event-row')).toEqual([]);
      expect(screen.getByTestId('merch-row-merch_holiday_vinyl')).toHaveAccessibleName(
        'A Very Laufey Holiday Vinyl, $34.00',
      );
      expect(screen.getByTestId('merch-row-merch_bewitched_tote')).toHaveTextContent(/\$28\.00/);

      await fireEvent.press(screen.getByTestId('artist-tab-music'));
      expect(screen.getByText('Popular')).toBeOnTheScreen();
      expect(rowIds('merch-row')).toEqual([]);
      expect(rowIds('track-row')).toHaveLength(5);

      await fireEvent.press(screen.getByTestId('artist-clip-preview'));
      expect(alert).toHaveBeenCalledTimes(2);
    });

    it('shows the artist error state for an unknown artist', async () => {
      await renderSearchApp('/search/artist/not-an-artist');

      expect(await screen.findByTestId('artist-error')).toHaveTextContent(/Couldn't load this artist/);
      expect(screen.getByTestId('artist-back')).toBeOnTheScreen();
    });
  });

  describe('playback controls', () => {
    it('plays from the first track, pauses and resumes with the Play button', async () => {
      await renderSearchApp(ARTIST_URL);
      const play = await screen.findByTestId('artist-play');
      expect(play).toHaveAccessibleName('Play');
      expect(play).not.toBeSelected();

      await fireEvent.press(play);
      await waitFor(() => expect(screen.getByTestId('artist-play')).toHaveAccessibleName('Pause'));
      expect(screen.getByTestId('artist-play')).toBeSelected();
      expect(screen.getByTestId('track-row-track_from_the_start')).toHaveAccessibleName(
        '1. From The Start, 937,554,546 plays, playing',
      );
      expect(screen.getByTestId('track-row-track_from_the_start')).toBeSelected();
      await expectServerPlayback({ activeTrackId: 'track_from_the_start', isPlaying: true, shuffleEnabled: false });

      await fireEvent.press(screen.getByTestId('artist-play'));
      await waitFor(() => expect(screen.getByTestId('artist-play')).toHaveAccessibleName('Play'));
      expect(screen.getByTestId('track-row-track_from_the_start')).toHaveAccessibleName(
        '1. From The Start, 937,554,546 plays, paused',
      );
      await expectServerPlayback({ activeTrackId: 'track_from_the_start', isPlaying: false, shuffleEnabled: false });

      await fireEvent.press(screen.getByTestId('artist-play'));
      await waitFor(() => expect(screen.getByTestId('artist-play')).toHaveAccessibleName('Pause'));
      await expectServerPlayback({ activeTrackId: 'track_from_the_start', isPlaying: true, shuffleEnabled: false });
    });

    it('toggles shuffle on and off', async () => {
      await renderSearchApp(ARTIST_URL);
      const shuffle = await screen.findByTestId('artist-shuffle');
      expect(shuffle).toHaveAccessibleName('Shuffle');
      expectChecked(shuffle, false);

      await fireEvent.press(shuffle);
      await waitFor(() => expectChecked(screen.getByTestId('artist-shuffle'), true));
      await expectServerPlayback({ activeTrackId: null, isPlaying: false, shuffleEnabled: true });

      await fireEvent.press(screen.getByTestId('artist-shuffle'));
      await waitFor(() => expectChecked(screen.getByTestId('artist-shuffle'), false));
      await expectServerPlayback({ activeTrackId: null, isPlaying: false, shuffleEnabled: false });
    });

    it('selects a track to play it and taps it again to pause and resume', async () => {
      await renderSearchApp(ARTIST_URL);
      const loverGirl = await screen.findByTestId('track-row-track_lover_girl');
      expect(loverGirl).not.toBeSelected();

      await fireEvent.press(loverGirl);
      await waitFor(() => expect(screen.getByTestId('track-row-track_lover_girl')).toBeSelected());
      expect(screen.getByTestId('track-row-track_lover_girl')).toHaveAccessibleName(
        '3. Lover Girl, 126,318,780 plays, playing',
      );
      expect(screen.getByTestId('track-row-track_from_the_start')).not.toBeSelected();
      expect(screen.getByTestId('artist-play')).toHaveAccessibleName('Pause');
      await expectServerPlayback({ activeTrackId: 'track_lover_girl', isPlaying: true, shuffleEnabled: false });

      await fireEvent.press(screen.getByTestId('track-row-track_lover_girl'));
      await waitFor(() =>
        expect(screen.getByTestId('track-row-track_lover_girl')).toHaveAccessibleName(
          '3. Lover Girl, 126,318,780 plays, paused',
        ),
      );
      expect(screen.getByTestId('artist-play')).toHaveAccessibleName('Play');
      await expectServerPlayback({ activeTrackId: 'track_lover_girl', isPlaying: false, shuffleEnabled: false });

      await fireEvent.press(screen.getByTestId('track-row-track_santa_baby'));
      await waitFor(() => expect(screen.getByTestId('track-row-track_santa_baby')).toBeSelected());
      expect(screen.getByTestId('track-row-track_lover_girl')).not.toBeSelected();
      await expectServerPlayback({ activeTrackId: 'track_santa_baby', isPlaying: true, shuffleEnabled: false });
    });
  });
});
