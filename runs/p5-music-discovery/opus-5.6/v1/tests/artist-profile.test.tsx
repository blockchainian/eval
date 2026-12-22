import { Alert } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { colors } from '@/theme';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';
import { observeActionMenus } from './support/action-menu';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { renderApp } from './support/render-app';

const LAUFEY_PROFILE = '/search/artist/laufey';

describe('Artist Profile', () => {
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

  async function waitForPlayback(expectedPlayback: Partial<PlaybackState>) {
    await waitFor(async () => {
      const playback = await mockApi.readJson<PlaybackState>(
        '/api/playback/state',
      );
      expect(playback).toMatchObject(expectedPlayback);
    });
  }

  describe('initial render', () => {
    it('renders the header and ranked tracks from the API', async () => {
      const artist = await mockApi.readJson<ArtistProfileResponse>(
        '/api/artists/laufey',
      );

      await renderApp(LAUFEY_PROFILE);

      expect(await screen.findByText(artist.monthlyListenersLabel)).toBeTruthy();
      expect(screen.getByRole('header', { name: artist.name })).toBeTruthy();
      for (const track of artist.popularTracks) {
        const playCountLabel = track.hasVideo
          ? `Video • ${track.playCountDisplay}`
          : track.playCountDisplay;
        expect(screen.getByText(track.title)).toBeTruthy();
        expect(screen.getByText(playCountLabel)).toBeTruthy();
      }
    });

    it('shows an error for an unknown artist and still allows going back', async () => {
      await renderApp('/search/artist/nobody');
      expect(
        await screen.findByText('Unable to load artist profile.'),
      ).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

      expect(await screen.findByText('Start browsing')).toBeTruthy();
    });
  });

  describe('content tabs', () => {
    it.each([
      ['Clips', 'Behind the Scenes at Studio'],
      ['Events', 'Event • Royal Albert Hall, London'],
      ['Merch', 'From The Start Canvas Tote'],
    ])('switches to %s', async (tabLabel, tabContent) => {
      await renderApp(LAUFEY_PROFILE);

      await fireEvent.press(await screen.findByRole('tab', { name: tabLabel }));

      expect(screen.getByText(tabContent)).toBeTruthy();
      expect(screen.getByRole('tab', { name: tabLabel })).toBeSelected();
      expect(screen.queryByText('Popular')).toBeNull();
    });

    it('returns to popular tracks under Music', async () => {
      await renderApp(LAUFEY_PROFILE);
      await fireEvent.press(await screen.findByRole('tab', { name: 'Merch' }));

      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));

      expect(screen.getByText('Popular')).toBeTruthy();
    });
  });

  describe('playback', () => {
    it('starts the first track, then pauses it', async () => {
      await renderApp(LAUFEY_PROFILE);

      await fireEvent.press(await screen.findByRole('button', { name: 'Play' }));
      const pauseButton = await screen.findByRole('button', { name: 'Pause' });
      expect(screen.getByText('From The Start')).toHaveStyle({
        color: colors.accent,
      });
      await waitForPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });

      await fireEvent.press(pauseButton);
      expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy();
      await waitForPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: false,
      });
    });

    it('moves the highlight to a tapped track and pauses it on a second tap', async () => {
      await renderApp(LAUFEY_PROFILE);
      await fireEvent.press(await screen.findByRole('button', { name: 'Play' }));

      await fireEvent.press(screen.getByText('Falling Behind'));
      await waitForPlayback({
        activeTrackId: 'track_falling_behind',
        isPlaying: true,
      });
      expect(screen.getByText('Falling Behind')).toHaveStyle({
        color: colors.accent,
      });
      expect(screen.getByText('From The Start')).toHaveStyle({
        color: colors.textPrimary,
      });

      await fireEvent.press(screen.getByText('Falling Behind'));
      await waitForPlayback({
        activeTrackId: 'track_falling_behind',
        isPlaying: false,
      });
    });

    it('toggles shuffle', async () => {
      await renderApp(LAUFEY_PROFILE);

      await fireEvent.press(
        await screen.findByRole('button', { name: 'Shuffle' }),
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
      });
      await waitForPlayback({ shuffleEnabled: true });
    });

    it('rolls back and reports a change the server never received', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp(LAUFEY_PROFILE);
      const shuffleButton = await screen.findByRole('button', {
        name: 'Shuffle',
      });

      process.env.EXPO_PUBLIC_API_URL = 'http://127.0.0.1:1';
      await fireEvent.press(shuffleButton);

      await waitFor(() => {
        expect(showAlert).toHaveBeenCalledTimes(1);
      });
      expect(
        screen.getByRole('button', { name: 'Shuffle' }),
      ).not.toBeSelected();
      process.env.EXPO_PUBLIC_API_URL = mockApi.baseUrl;
    });
  });

  describe('menus and previews', () => {
    it('follows the artist from the header menu', async () => {
      const actionMenus = observeActionMenus();
      await renderApp(LAUFEY_PROFILE);
      await fireEvent.press(
        await screen.findByRole('button', { name: 'More options for Laufey' }),
      );

      await actionMenus.choose('Follow');

      expect(await screen.findByText('Following')).toBeTruthy();
    });

    it('previews the first clip from the thumbnail', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp(LAUFEY_PROFILE);

      await fireEvent.press(
        await screen.findByRole('button', { name: 'Preview clip from Laufey' }),
      );

      expect(showAlert).toHaveBeenCalledWith(
        'Behind the Scenes at Studio',
        '0:28',
      );
    });
  });
});
