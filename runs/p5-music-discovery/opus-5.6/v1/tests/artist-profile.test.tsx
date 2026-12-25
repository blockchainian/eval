import { ActionSheetIOS } from 'react-native';
import { screen, userEvent, waitFor } from '@testing-library/react-native';
import {
  startMockApiServer,
  type MockApiServer,
} from './support/mock-api-server';
import { renderApp } from './support/render-app';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';

const ARTIST_URL = '/search/artist/laufey';

describe('Artist profile', () => {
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

  function getArtist() {
    return mockApi.getJson<ArtistProfileResponse>('/api/artists/laufey');
  }

  async function expectServerPlayback(expectedPlayback: Partial<PlaybackState>) {
    await waitFor(async () => {
      const playback = await mockApi.getJson<PlaybackState>('/api/playback/state');
      expect(playback).toMatchObject(expectedPlayback);
    });
  }

  async function openArtistProfile() {
    await renderApp(ARTIST_URL);
    await screen.findByRole('header', { name: 'Popular' });
  }

  async function pressButton(name: string | RegExp) {
    const button = await screen.findByRole('button', { name });
    await userEvent.press(button);
  }

  describe('header', () => {
    it('renders the artist and popular tracks from the API', async () => {
      const artist = await getArtist();
      await openArtistProfile();

      expect(screen.getByRole('header', { name: artist.name })).toBeTruthy();
      expect(screen.getByText(artist.monthlyListenersLabel)).toBeTruthy();
      for (const track of artist.popularTracks) {
        expect(screen.getByText(track.title)).toBeTruthy();
        expect(
          screen.getByText(
            track.hasVideo
              ? `Video • ${track.playCountDisplay}`
              : track.playCountDisplay,
          ),
        ).toBeTruthy();
      }
    });

    it('persists a follow on the server', async () => {
      await openArtistProfile();

      await pressButton('Follow Laufey');

      expect(
        await screen.findByRole('button', { name: 'Following Laufey' }),
      ).toBeSelected();
      await waitFor(async () => {
        expect((await getArtist()).isFollowing).toBe(true);
      });
    });

    it('shows an error state for an unknown artist', async () => {
      await renderApp('/search/artist/unknown-artist');

      expect(await screen.findByText("Couldn't load this artist")).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    });
  });

  describe('content tabs', () => {
    it('switches between clips, events and merch', async () => {
      const artist = await getArtist();
      await openArtistProfile();

      await userEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(await screen.findByText(artist.clips[0].title)).toBeTruthy();
      expect(screen.queryByText('Popular')).toBeNull();

      await userEvent.press(screen.getByRole('tab', { name: 'Events' }));
      expect(await screen.findByText(artist.events[0].subtitle)).toBeTruthy();

      await userEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(await screen.findByText(artist.merch[0].priceDisplay)).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Merch' })).toBeSelected();
    });

    it('persists a saved event on the server', async () => {
      const [event] = (await getArtist()).events;
      await openArtistProfile();

      await userEvent.press(screen.getByRole('tab', { name: 'Events' }));
      await pressButton(`Save ${event.title}, ${event.venue} to Your Library`);

      expect(
        await screen.findByRole('button', {
          name: `Remove ${event.title}, ${event.venue} from Your Library`,
        }),
      ).toBeSelected();
      await waitFor(async () => {
        expect((await getArtist()).events[0].isSaved).toBe(true);
      });
    });
  });

  describe('playback', () => {
    it('starts the first track and then pauses it', async () => {
      const [firstTrack] = (await getArtist()).popularTracks;
      await openArtistProfile();

      await pressButton('Play Laufey');
      await expectServerPlayback({
        activeTrackId: firstTrack.id,
        isPlaying: true,
      });

      await pressButton('Pause Laufey');
      await expectServerPlayback({
        activeTrackId: firstTrack.id,
        isPlaying: false,
      });
    });

    it('plays the selected track', async () => {
      await openArtistProfile();

      await pressButton(/^Lover Girl,/);

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /^Lover Girl,/ }),
        ).toBeSelected();
      });
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: true,
      });
    });

    it('toggles shuffle without changing what is playing', async () => {
      await mockApi.postJson('/api/playback/state', {
        trackId: 'track_santa_baby',
        isPlaying: true,
      });
      await openArtistProfile();

      await pressButton('Shuffle');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
      });
      await expectServerPlayback({
        activeTrackId: 'track_santa_baby',
        isPlaying: true,
        shuffleEnabled: true,
      });
    });
  });

  it('saves a track from its menu', async () => {
    const showActionSheet = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation((options, onSelect) => {
        onSelect(options.options.indexOf('Save to Library'));
      });
    await openArtistProfile();

    await pressButton('More options for From The Start');

    expect(showActionSheet).toHaveBeenCalledTimes(1);
    await waitFor(async () => {
      expect((await getArtist()).popularTracks[0].isSaved).toBe(true);
    });
  });
});
