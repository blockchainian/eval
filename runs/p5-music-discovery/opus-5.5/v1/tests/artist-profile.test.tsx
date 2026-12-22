import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import type { ArtistProfileResponse, PlaybackState } from '@/types/music';
import { setupMockApi } from './support/mock-api';
import { renderApp } from './support/render-app';

const api = setupMockApi();

function waitForPlayback(predicate: (playback: PlaybackState) => boolean) {
  return api.until<PlaybackState>('/api/playback/state', predicate);
}

async function renderArtist(): Promise<ArtistProfileResponse> {
  const artist = await api.request<ArtistProfileResponse>('/api/artists/laufey');
  await renderApp('/search/artist/laufey');
  await waitFor(() => expect(screen.getByText(artist.monthlyListenersLabel)).toBeTruthy());
  return artist;
}

function trackButton(rank: number, title: string) {
  return screen.getByRole('button', { name: new RegExp(`^${rank}\\. ${title},`) });
}

describe('Artist Profile', () => {
  describe('initial render', () => {
    it('binds the hero, listeners, actions, tabs and popular tracks to the API', async () => {
      const artist = await renderArtist();

      expect(screen.getByRole('header', { name: artist.name })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Follow' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Shuffle' })).toBeTruthy();
      expect(screen.getByRole('button', { name: `Preview clip from ${artist.name}` })).toBeTruthy();
      expect(screen.getByRole('header', { name: 'Popular' })).toBeTruthy();

      for (const tab of artist.tabs) {
        expect(screen.getByRole('button', { name: tab })).toBeTruthy();
      }
      expect(screen.getByRole('button', { name: artist.tabs[0], selected: true })).toBeTruthy();

      for (const track of artist.popularTracks) {
        expect(screen.getByText(track.title)).toBeTruthy();
        expect(screen.getByText(track.playCountDisplay)).toBeTruthy();
        expect(trackButton(track.rank, track.title)).toBeTruthy();
      }
      const videoTracks = artist.popularTracks.filter((track) => track.hasVideo);
      expect(screen.getAllByText('Video •')).toHaveLength(videoTracks.length);
    });

    it('shows an error state for an unknown artist', async () => {
      await renderApp('/search/artist/unknown-artist');

      await waitFor(() => expect(screen.getByText("Couldn't load this artist")).toBeTruthy());
      expect(screen.getByText('Artist not found: unknown-artist')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    });
  });

  describe('content tabs', () => {
    it('switches between Music, Clips, Events and Merch with live API data', async () => {
      const artist = await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Clips' }));
      expect(screen.getByRole('button', { name: 'Clips', selected: true })).toBeTruthy();
      expect(screen.queryByRole('header', { name: 'Popular' })).toBeNull();
      for (const clip of artist.clips) {
        expect(screen.getByText(clip.title)).toBeTruthy();
        expect(screen.getByText(clip.durationLabel)).toBeTruthy();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Events' }));
      for (const event of artist.events) {
        expect(screen.getByText(event.subtitle)).toBeTruthy();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Merch' }));
      for (const item of artist.merch) {
        expect(screen.getByText(item.title)).toBeTruthy();
        expect(screen.getByText(item.priceDisplay)).toBeTruthy();
      }

      await fireEvent.press(screen.getByRole('button', { name: 'Music' }));
      expect(screen.getByRole('header', { name: 'Popular' })).toBeTruthy();
    });

    it('reflects and toggles live saved state on Events', async () => {
      const artist = await renderArtist();
      const [event] = artist.events;
      const label = `${event.title} ${event.monthShort} ${event.dayOfMonth}`;

      await fireEvent.press(screen.getByRole('button', { name: 'Events' }));
      await fireEvent.press(screen.getByRole('button', { name: `Save ${label} to Library` }));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: `Remove ${label} from Library` })).toBeTruthy(),
      );
      await api.until<ArtistProfileResponse>('/api/artists/laufey', (saved) => saved.events[0].isSaved);
    });
  });

  describe('playback controls', () => {
    it('starts track 1 with Play, then pauses with the same button', async () => {
      const artist = await renderArtist();
      const [first] = artist.popularTracks;

      await fireEvent.press(screen.getByRole('button', { name: 'Play' }));

      await waitFor(() => expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy());
      await waitForPlayback(
        (playback) => playback.activeTrackId === first.id && playback.isPlaying && !playback.shuffleEnabled,
      );
      expect(screen.getByRole('button', { name: /From The Start, .*Now playing/, selected: true })).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));

      await waitFor(() => expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy());
      await waitForPlayback((playback) => playback.activeTrackId === first.id && !playback.isPlaying);
    });

    it('toggles shuffle against the API', async () => {
      await renderArtist();

      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      await waitForPlayback((playback) => playback.shuffleEnabled === true);
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Shuffle', selected: true })).toBeTruthy(),
      );

      await fireEvent.press(screen.getByRole('button', { name: 'Shuffle' }));
      await waitForPlayback((playback) => playback.shuffleEnabled === false);
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Shuffle', selected: false })).toBeTruthy(),
      );
    });

    it('selects a track, then toggles it between playing and paused', async () => {
      const artist = await renderArtist();
      const track = artist.popularTracks[3];

      await fireEvent.press(trackButton(track.rank, track.title));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /Falling Behind, .*Now playing/, selected: true })).toBeTruthy(),
      );
      await waitForPlayback((playback) => playback.activeTrackId === track.id && playback.isPlaying);

      await fireEvent.press(trackButton(track.rank, track.title));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /Falling Behind, .*Paused/ })).toBeTruthy(),
      );
      await waitForPlayback((playback) => playback.activeTrackId === track.id && !playback.isPlaying);
    });
  });
});
