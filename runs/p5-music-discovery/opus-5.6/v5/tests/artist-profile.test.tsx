import { ActionSheetIOS } from 'react-native';
import {
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { PlaybackState } from '@/types/music';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { renderApp } from './support/render-app';

describe('Artist profile', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(() => mockApi.reset());

  afterEach(() => jest.restoreAllMocks());

  afterAll(() => mockApi.stop());

  async function openArtistProfile() {
    await renderApp('/search/artist/laufey');
    await screen.findByText('36.2M monthly listeners');

    return userEvent.setup();
  }

  async function expectServerPlayback(playback: Partial<PlaybackState>) {
    await waitFor(async () => {
      const response = await fetch(`${mockApi.baseUrl}/api/playback/state`);
      expect(await response.json()).toMatchObject(playback);
    });
  }

  describe('content', () => {
    it('renders the live artist profile', async () => {
      await openArtistProfile();

      expect(screen.getByRole('header', { name: 'Laufey' })).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Video • 126,318,780')).toBeTruthy();
    });

    it('switches between the artist tabs', async () => {
      const user = await openArtistProfile();

      await user.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      expect(screen.queryByText('From The Start')).toBeNull();

      await user.press(screen.getByRole('tab', { name: 'Events' }));
      expect(
        screen.getByText('Event • Royal Albert Hall, London'),
      ).toBeTruthy();

      await user.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('$34.00')).toBeTruthy();

      await user.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByRole('tab', { name: 'Music' })).toBeSelected();
      expect(screen.getByText('From The Start')).toBeTruthy();
    });

    it('shows an error with a way back for an unknown artist', async () => {
      await renderApp('/search/artist/unknown-artist');

      expect(
        await screen.findByText('Artist not found', {}, { timeout: 4000 }),
      ).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    });
  });

  describe('playback', () => {
    it('starts the first track and pauses it from the Play button', async () => {
      const user = await openArtistProfile();

      await user.press(screen.getByRole('button', { name: 'Play' }));
      const pauseButton = await screen.findByRole('button', { name: 'Pause' });
      expect(screen.getByTestId('track-row-track_from_the_start')).toBeSelected();
      await expectServerPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });

      await user.press(pauseButton);
      expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy();
      await expectServerPlayback({ isPlaying: false });
    });

    it('toggles shuffle', async () => {
      const user = await openArtistProfile();

      await user.press(screen.getByRole('button', { name: 'Shuffle' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
      });
      await expectServerPlayback({ shuffleEnabled: true });
    });

    it('plays the pressed track and pauses it when pressed again', async () => {
      const user = await openArtistProfile();
      const trackRow = screen.getByTestId('track-row-track_lover_girl');

      await user.press(trackRow);
      await screen.findByRole('button', { name: 'Pause' });
      expect(within(trackRow).getByText('Lover Girl')).toHaveStyle({
        color: '#1ED860',
      });
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: true,
      });

      await user.press(trackRow);
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: false,
      });
    });
  });

  describe('library', () => {
    it('saves a track from its menu', async () => {
      const showActionSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation((_options, selectOption) => selectOption(0));
      const user = await openArtistProfile();
      const menuButton = screen.getByRole('button', {
        name: 'More options for From The Start',
      });

      await user.press(menuButton);

      await waitFor(async () => {
        const response = await fetch(`${mockApi.baseUrl}/api/artists/laufey`);
        const { popularTracks } = await response.json();
        expect(popularTracks[0].isSaved).toBe(true);
      });

      showActionSheet.mockImplementation(() => {});
      await user.press(menuButton);
      expect(showActionSheet.mock.lastCall?.[0].options).toContain(
        'Remove from Library',
      );
    });

    it('saves an event', async () => {
      const user = await openArtistProfile();
      await user.press(screen.getByRole('tab', { name: 'Events' }));

      await user.press(
        screen.getByRole('button', {
          name: 'Save Laufey, Madison Square Garden, New York to Library',
        }),
      );

      expect(
        await screen.findByRole('button', {
          name: 'Remove Laufey, Madison Square Garden, New York from Library',
        }),
      ).toBeSelected();
    });
  });
});
