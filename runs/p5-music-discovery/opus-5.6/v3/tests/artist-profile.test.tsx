import { ActionSheetIOS } from 'react-native';
import {
  fireEvent,
  renderRouter,
  screen,
  waitFor,
} from 'expo-router/testing-library';
import { fetchArtistProfile, searchCatalog } from '@/lib/api/client';
import { colors } from '@/theme';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';
import { expectServerState } from './support/expect-server-state';
import { useMockApiServer } from './support/mock-api-server';

describe('Artist Profile', () => {
  useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders the live artist profile', async () => {
    await openArtistProfile();

    expect(screen.getByText('36.2M monthly listeners')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Popular' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Lover Girl, video, 126,318,780 plays' }),
    ).toBeOnTheScreen();
  });

  describe('library and follow actions', () => {
    it('persists Follow', async () => {
      await openArtistProfile();

      await pressButton('Follow Laufey');

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
      await expectServerState(fetchLaufey, { isFollowing: true });
    });

    it('follows the artist from the header menu', async () => {
      selectSheetOption('Follow');
      await openArtistProfile();

      await pressButton('More options for Laufey');

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeOnTheScreen();
    });

    it('persists a track saved from its menu', async () => {
      selectSheetOption('Save to Library');
      await openArtistProfile();

      await pressButton('More options for Winter Wonderland');

      const savedTrack = { id: 'track_winter_wonderland', isSaved: true };
      await expectServerState(() => searchCatalog('winter wonderland'), {
        results: expect.arrayContaining([expect.objectContaining(savedTrack)]),
      });
    });
  });

  describe('content tabs', () => {
    it.each([
      ['Clips', 'Behind the Scenes at Studio, 0:28'],
      ['Merch', 'A Very Laufey Holiday Vinyl, $34.00'],
    ])('shows the %s section', async (tab, rowLabel) => {
      await openArtistProfile();

      await fireEvent.press(screen.getByRole('tab', { name: tab }));

      expect(screen.getByRole('tab', { name: tab })).toBeSelected();
      expect(screen.getByLabelText(rowLabel)).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
    });

    it('shows events with their live save state', async () => {
      const eventTitle = 'Laufey at Royal Albert Hall, London';
      const initialArtist = await fetchLaufey();
      const { id: eventId, isSaved: wasSaved } = initialArtist.events[1];
      await openArtistProfile();

      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));
      await pressButton(
        wasSaved
          ? `Remove ${eventTitle} from Library`
          : `Save ${eventTitle} to Library`,
      );

      const toggledEvent = { id: eventId, isSaved: !wasSaved };
      await expectServerState(fetchLaufey, {
        events: expect.arrayContaining([expect.objectContaining(toggledEvent)]),
      });
    });
  });

  describe('playback', () => {
    it('starts the first track and then pauses it', async () => {
      await openArtistProfile();

      await pressButton('Play Laufey');
      await screen.findByRole('button', { name: 'Pause Laufey' });
      await expectPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });
      expect(screen.getByText('From The Start')).toHaveStyle({
        color: colors.accent,
      });

      await pressButton('Pause Laufey');
      await screen.findByRole('button', { name: 'Play Laufey' });
      await expectPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: false,
      });
    });

    it('plays a selected track and pauses it when pressed again', async () => {
      const trackLabel = 'Falling Behind, 454,892,464 plays';
      await openArtistProfile();

      await pressButton(trackLabel);
      await screen.findByRole('button', { name: trackLabel, selected: true });
      await expectPlayback({
        activeTrackId: 'track_falling_behind',
        isPlaying: true,
      });

      await pressButton(trackLabel);
      await expectPlayback({
        activeTrackId: 'track_falling_behind',
        isPlaying: false,
      });
    });

    it('toggles shuffle', async () => {
      const { playback: initialPlayback } = await fetchLaufey();
      const isShuffleExpected = !initialPlayback.shuffleEnabled;
      await openArtistProfile();

      await pressButton('Shuffle');

      await screen.findByRole('button', {
        name: 'Shuffle',
        selected: isShuffleExpected,
      });
      await expectPlayback({ shuffleEnabled: isShuffleExpected });
    });
  });

  it('opens a native sheet for the clip preview', async () => {
    const sheetSpy = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => undefined);
    await openArtistProfile();

    await pressButton('Preview clip, Behind the Scenes at Studio');

    expect(sheetSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Behind the Scenes at Studio',
        message: '0:28',
      }),
      expect.any(Function),
    );
  });

  it('returns to Search from a direct deep link', async () => {
    await openArtistProfile();

    await pressButton('Back');

    await waitFor(() => expect(screen).toHavePathname('/search'));
  });

  it('shows an error with retry for an unknown artist', async () => {
    await renderRouter('./src/app', { initialUrl: '/search/artist/unknown' });

    // The query retries once after a second before it reports the error.
    const errorMessage = await screen.findByText(
      'Couldn’t load this artist',
      {},
      { timeout: 4000 },
    );

    expect(errorMessage).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });
});

async function openArtistProfile(): Promise<void> {
  await renderRouter('./src/app', { initialUrl: '/search/artist/laufey' });
  await screen.findByRole('header', { name: 'Laufey' });
}

async function pressButton(name: string): Promise<void> {
  await fireEvent.press(screen.getByRole('button', { name }));
}

function selectSheetOption(optionLabel: string): void {
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(({ options }, onSelect) =>
      onSelect(options.indexOf(optionLabel)),
    );
}

function fetchLaufey(): Promise<ArtistProfileResponse> {
  return fetchArtistProfile('laufey');
}

function expectPlayback(expectedPlayback: Partial<PlaybackState>): Promise<void> {
  return expectServerState(fetchLaufey, {
    playback: expect.objectContaining(expectedPlayback),
  });
}
