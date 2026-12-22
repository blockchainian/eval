import { Alert } from 'react-native';
import { screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';
import { MockApiServer } from './support/mock-api-server';
import {
  chooseMenuAction,
  findArtistProfile,
  renderApp,
} from './support/render-app';

const LAUFEY_PROFILE_URL = '/search/artist/laufey';
const FIRST_TRACK_ID = 'track_from_the_start';
const THIRD_TRACK_ID = 'track_lover_girl';

describe('Artist Profile', () => {
  const mockApi = new MockApiServer();

  beforeAll(() => mockApi.start());
  beforeEach(() => mockApi.reset());
  afterAll(() => mockApi.stop());

  function readArtist() {
    return mockApi.readJson<ArtistProfileResponse>('/api/artists/laufey');
  }

  async function expectServerPlayback(expected: PlaybackState) {
    await waitFor(async () => {
      const playback = await mockApi.readJson<PlaybackState>(
        '/api/playback/state',
      );
      expect(playback).toEqual(expected);
    });
  }

  describe('initial render', () => {
    it('shows the listeners, tabs and popular tracks from the API', async () => {
      const artist = await readArtist();

      await renderApp(LAUFEY_PROFILE_URL);

      const profile = await findArtistProfile();
      expect(profile.getByText(artist.name)).toBeTruthy();
      expect(profile.getByText(artist.monthlyListenersLabel)).toBeTruthy();
      for (const tab of artist.tabs) {
        expect(profile.getByRole('tab', { name: tab })).toBeTruthy();
      }
      for (const track of artist.popularTracks) {
        expect(profile.getByText(track.title)).toBeTruthy();
        expect(profile.getByText(track.playCountDisplay)).toBeTruthy();
      }
    });

    it('shows an error for an unknown artist and can still go back', async () => {
      const user = userEvent.setup();
      const app = await renderApp('/search/artist/nobody');
      expect(
        await screen.findByText(
          'Couldn’t load this artist',
          {},
          { timeout: 4000 },
        ),
      ).toBeTruthy();

      await user.press(screen.getByTestId('back-button'));

      await waitFor(() => expect(app.getPathname()).toBe('/search'));
    });
  });

  describe('content tabs', () => {
    it('switches between the live Music, Clips, Events and Merch sections', async () => {
      const user = userEvent.setup();
      const artist = await readArtist();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();
      expect(profile.getByRole('tab', { name: 'Music' })).toBeSelected();

      await user.press(profile.getByRole('tab', { name: 'Clips' }));
      expect(profile.getByText(artist.clips[0].title)).toBeTruthy();
      expect(profile.queryByText('Popular')).toBeNull();

      await user.press(profile.getByRole('tab', { name: 'Events' }));
      expect(profile.getByText(artist.events[1].subtitle)).toBeTruthy();

      await user.press(profile.getByRole('tab', { name: 'Merch' }));
      expect(profile.getByText(artist.merch[0].priceDisplay)).toBeTruthy();

      await user.press(profile.getByRole('tab', { name: 'Music' }));
      expect(profile.getByText('Popular')).toBeTruthy();
    });

    it('saves an event', async () => {
      const user = userEvent.setup();
      const { events } = await readArtist();
      const saveButtonTestId = `save-button-${events[1].id}`;
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();
      await user.press(profile.getByRole('tab', { name: 'Events' }));

      await user.press(profile.getByTestId(saveButtonTestId));

      expect(profile.getByTestId(saveButtonTestId)).toBeSelected();
      await waitFor(async () => {
        const artist = await readArtist();
        expect(artist.events[1].isSaved).toBe(true);
      });
    });

    it('previews the clip behind the header thumbnail', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const user = userEvent.setup();
      const { clips } = await readArtist();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await user.press(profile.getByTestId('clip-preview-button'));

      expect(showAlert).toHaveBeenCalledWith(
        clips[0].title,
        expect.stringContaining(clips[0].durationLabel),
      );
      showAlert.mockRestore();
    });
  });

  describe('playback', () => {
    it('starts the first track from Play and then pauses it', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await user.press(profile.getByRole('button', { name: 'Play' }));
      await expectServerPlayback({
        activeTrackId: FIRST_TRACK_ID,
        isPlaying: true,
        shuffleEnabled: false,
      });
      expect(profile.getByText('From The Start')).toHaveStyle({
        color: '#1ED860',
      });

      await user.press(profile.getByRole('button', { name: 'Pause' }));
      await expectServerPlayback({
        activeTrackId: FIRST_TRACK_ID,
        isPlaying: false,
        shuffleEnabled: false,
      });
    });

    it('toggles shuffle', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await user.press(profile.getByTestId('shuffle-button'));

      expect(profile.getByTestId('shuffle-button')).toBeSelected();
      await expectServerPlayback({
        activeTrackId: null,
        isPlaying: false,
        shuffleEnabled: true,
      });
    });

    it('selects a track, moves to another one and pauses it', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await user.press(profile.getByTestId(`popular-track-${FIRST_TRACK_ID}`));
      await user.press(profile.getByTestId(`popular-track-${THIRD_TRACK_ID}`));
      await expectServerPlayback({
        activeTrackId: THIRD_TRACK_ID,
        isPlaying: true,
        shuffleEnabled: false,
      });
      expect(
        profile.getByTestId(`popular-track-${FIRST_TRACK_ID}`),
      ).not.toBeSelected();
      expect(
        profile.getByTestId(`popular-track-${THIRD_TRACK_ID}`),
      ).toBeSelected();

      await user.press(profile.getByTestId(`popular-track-${THIRD_TRACK_ID}`));
      await expectServerPlayback({
        activeTrackId: THIRD_TRACK_ID,
        isPlaying: false,
        shuffleEnabled: false,
      });
    });
  });

  describe('overflow menus', () => {
    it('saves a popular track', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await chooseMenuAction(
        () =>
          user.press(
            profile.getByTestId(`track-overflow-button-${FIRST_TRACK_ID}`),
          ),
        'Save to Library',
      );

      await waitFor(async () => {
        const { popularTracks } = await readArtist();
        expect(popularTracks[0].isSaved).toBe(true);
      });
    });

    it('follows the artist from the header menu', async () => {
      const user = userEvent.setup();
      await renderApp(LAUFEY_PROFILE_URL);
      const profile = await findArtistProfile();

      await chooseMenuAction(
        () => user.press(profile.getByTestId('artist-overflow-button')),
        'Follow',
      );

      expect(await profile.findByText('Following')).toBeTruthy();
    });
  });
});
