import { ActionSheetIOS } from 'react-native';
import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { useMockApi } from './support/mock-api-process';
import { renderApp } from './support/render-app';

async function renderArtist() {
  await renderApp('/search/artist/laufey');
  await screen.findByText('36.2M monthly listeners');
}

async function readPlaybackState() {
  const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/playback/state`);
  return response.json();
}

async function expectPlayback(expectedPlayback: Record<string, unknown>) {
  await waitFor(async () => {
    const playback = await readPlaybackState();
    expect(playback).toMatchObject(expectedPlayback);
  });
}

describe('Artist profile', () => {
  useMockApi();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('content', () => {
    it('renders live artist data', async () => {
      await renderArtist();

      expect(screen.getByText('Laufey')).toBeTruthy();
      expect(screen.getByText('From The Start')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
    });

    it('switches sections with the tabs', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      expect(screen.getByText('Event • Royal Albert Hall, London')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('$28.00')).toBeTruthy();
      expect(screen.queryByText('From The Start')).toBeNull();
    });

    it('shows a not-found state for an unknown artist', async () => {
      await renderApp('/search/artist/nobody');

      expect(await screen.findByText('Artist not found')).toBeTruthy();
    });
  });

  describe('playback', () => {
    it('starts the first track and then pauses it', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(await screen.findByRole('button', { name: 'Pause' }));
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: false });
    });

    it('toggles shuffle', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));

      await expectPlayback({ shuffleEnabled: true });
      expect(await screen.findByRole('button', { name: 'Shuffle', selected: true })).toBeTruthy();
    });

    it('selects a track and toggles it on a second tap', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Lover Girl' }));
      await expectPlayback({ activeTrackId: 'track_lover_girl', isPlaying: true });
      expect(await screen.findByRole('button', { name: 'Lover Girl', selected: true })).toBeTruthy();
      await screen.findByRole('button', { name: 'Pause' });

      await fireEvent.press(screen.getByRole('button', { name: 'Lover Girl' }));
      await expectPlayback({ activeTrackId: 'track_lover_girl', isPlaying: false });
    });
  });

  describe('library', () => {
    it('follows the artist', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Follow Laufey' }));

      expect(await screen.findByRole('button', { name: 'Following Laufey' })).toBeTruthy();
    });

    it('saves a track from its action sheet', async () => {
      const showSheet = jest
        .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
        .mockImplementation(() => {})
        .mockImplementationOnce((_options, selectOption) => selectOption(0));
      await renderArtist();
      const trackMenu = screen.getByRole('button', { name: 'More options for From The Start' });

      await fireEvent.press(trackMenu);

      await waitFor(() => {
        fireEvent.press(trackMenu);
        const latestOptions = showSheet.mock.lastCall?.[0].options;
        expect(latestOptions).toContain('Remove from Library');
      });
    });

    it('reflects a saved event in the Events tab', async () => {
      await renderArtist();
      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      const saveName = 'Laufey at Royal Albert Hall, London';

      await fireEvent.press(screen.getByRole('button', { name: `Save ${saveName}` }));

      expect(await screen.findByRole('button', { name: `Remove ${saveName}` })).toBeTruthy();
    });
  });
});
