import {
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import { setUpMockApiServer } from './support/mock-api-server';
import { spyOnAlert } from './support/native-dialogs';
import { pressButton, renderApp } from './support/render-app';

const LAUFEY_PROFILE_URL = '/search/artist/laufey';
const ACTIVE_TRACK_COLOR = '#1ED860';

const FIRST_TRACK = {
  id: 'track_from_the_start',
  title: 'From The Start',
  rowName: '1. From The Start, 937,554,546 plays',
};
const VIDEO_TRACK = {
  id: 'track_lover_girl',
  title: 'Lover Girl',
  rowName: '3. Lover Girl, 126,318,780 plays, video',
};

const mockApi = setUpMockApiServer();

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Artist profile', () => {
  describe('content', () => {
    it('shows the artist and the ranked popular tracks', async () => {
      await renderApp(LAUFEY_PROFILE_URL);

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
      expect(screen.getByText('Laufey')).toBeOnTheScreen();
      for (const rowName of [
        FIRST_TRACK.rowName,
        '2. Winter Wonderland, 172,661,391 plays',
        VIDEO_TRACK.rowName,
        '4. Falling Behind, 454,892,464 plays',
        '5. Santa Baby, 68,819,412 plays',
      ]) {
        expect(screen.getByRole('button', { name: rowName })).toBeOnTheScreen();
      }
    });

    it('previews the first clip in a native alert', async () => {
      const alertSpy = spyOnAlert();
      await renderApp(LAUFEY_PROFILE_URL);

      await pressButton('Preview clip');

      const alertText = alertSpy.mock.calls[0]?.slice(0, 2).join(' ');
      expect(alertText).toContain('Behind the Scenes at Studio');
      expect(alertText).toContain('0:28');
    });
  });

  describe('tabs', () => {
    it.each([
      {
        tab: 'Clips',
        texts: [
          'Behind the Scenes at Studio',
          '0:28',
          'Lover Girl Acoustic Preview',
          '0:34',
        ],
      },
      {
        tab: 'Events',
        texts: [
          'Event • Madison Square Garden, New York',
          'Event • Royal Albert Hall, London',
        ],
      },
      {
        tab: 'Merch',
        texts: [
          'A Very Laufey Holiday Vinyl',
          '$34.00',
          'From The Start Canvas Tote',
          '$28.00',
        ],
      },
    ])('replaces the popular tracks with $tab', async ({ tab, texts }) => {
      await renderApp(LAUFEY_PROFILE_URL);
      const tabButton = await screen.findByRole('tab', { name: tab });

      await fireEvent.press(tabButton);

      for (const text of texts) {
        expect(await screen.findByText(text)).toBeOnTheScreen();
      }
      expect(screen.getByRole('tab', { name: tab })).toBeSelected();
      expect(screen.queryByText('Popular')).not.toBeOnTheScreen();
    });

    it('returns to the popular tracks from another tab', async () => {
      await renderApp(LAUFEY_PROFILE_URL);
      const merchTab = await screen.findByRole('tab', { name: 'Merch' });
      await fireEvent.press(merchTab);

      const musicTab = screen.getByRole('tab', { name: 'Music' });
      await fireEvent.press(musicTab);

      expect(await screen.findByText('Popular')).toBeOnTheScreen();
    });
  });

  describe('playback', () => {
    it('starts the first track when none is active', async () => {
      await renderApp(LAUFEY_PROFILE_URL);

      await pressButton('Play');

      expect(
        await screen.findByRole('button', {
          name: FIRST_TRACK.rowName,
          selected: true,
        }),
      ).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
      await waitFor(async () => {
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: FIRST_TRACK.id,
          isPlaying: true,
        });
      });
    });

    it('pauses without losing the active track', async () => {
      await renderApp(LAUFEY_PROFILE_URL);
      await pressButton(VIDEO_TRACK.rowName);

      await pressButton('Pause');

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      await waitFor(async () => {
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: VIDEO_TRACK.id,
          isPlaying: false,
        });
      });
    });

    it('plays the pressed track and highlights its title', async () => {
      await renderApp(LAUFEY_PROFILE_URL);

      await pressButton(VIDEO_TRACK.rowName);

      const playingRow = await screen.findByRole('button', {
        name: VIDEO_TRACK.rowName,
        selected: true,
      });
      expect(within(playingRow).getByText(VIDEO_TRACK.title)).toHaveStyle({
        color: ACTIVE_TRACK_COLOR,
      });
      await waitFor(async () => {
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: VIDEO_TRACK.id,
          isPlaying: true,
        });
      });
    });

    it('moves the highlight when another track is pressed', async () => {
      await renderApp(LAUFEY_PROFILE_URL);
      await pressButton(FIRST_TRACK.rowName);
      await screen.findByRole('button', { name: 'Pause' });

      await pressButton(VIDEO_TRACK.rowName);

      await waitFor(async () => {
        const { activeTrackId } = await mockApi.readPlayback();
        expect(activeTrackId).toBe(VIDEO_TRACK.id);
      });
      const previousRow = screen.getByRole('button', {
        name: FIRST_TRACK.rowName,
      });
      expect(previousRow).not.toBeSelected();
      expect(within(previousRow).getByText(FIRST_TRACK.title)).not.toHaveStyle({
        color: ACTIVE_TRACK_COLOR,
      });
    });

    it('pauses when the playing track is pressed again', async () => {
      await renderApp(LAUFEY_PROFILE_URL);
      await pressButton(FIRST_TRACK.rowName);
      await screen.findByRole('button', { name: 'Pause' });

      await pressButton(FIRST_TRACK.rowName);

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      await waitFor(async () => {
        expect(await mockApi.readPlayback()).toMatchObject({
          activeTrackId: FIRST_TRACK.id,
          isPlaying: false,
        });
      });
    });

    it('turns shuffle on and off', async () => {
      await renderApp(LAUFEY_PROFILE_URL);

      await pressButton('Shuffle');
      await waitFor(async () => {
        const { shuffleEnabled } = await mockApi.readPlayback();
        expect(shuffleEnabled).toBe(true);
      });
      expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();

      await pressButton('Shuffle');
      await waitFor(async () => {
        const { shuffleEnabled } = await mockApi.readPlayback();
        expect(shuffleEnabled).toBe(false);
      });
      expect(screen.getByRole('button', { name: 'Shuffle' })).not.toBeSelected();
    });
  });

  describe('navigation', () => {
    it('goes back to Search home when opened from a deep link', async () => {
      await renderApp(LAUFEY_PROFILE_URL);

      await pressButton('Go back');

      expect(await screen.findByText('Start browsing')).toBeOnTheScreen();
    });
  });

  describe('when the artist cannot be loaded', () => {
    it('shows an error for an unknown artist', async () => {
      await renderApp('/search/artist/unknown-artist');

      expect(
        await screen.findByText('Unable to load this artist'),
      ).toBeOnTheScreen();
    });

    it('loads the profile after trying again once the API is back', async () => {
      await mockApi.disconnectApp();
      await renderApp(LAUFEY_PROFILE_URL);
      await screen.findByText('Unable to load this artist');

      mockApi.reconnectApp();
      await pressButton('Try again');

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
    });
  });
});
