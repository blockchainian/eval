import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { spyOnActionSheet } from './support/action-sheet';
import { useMockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

const ARTIST_URL = '/search/artist/laufey';
const FIRST_TRACK_ROW = 'From The Start, 937,554,546 plays';
const LOVER_GIRL_ROW = 'Lover Girl, 126,318,780 plays';

describe('Artist profile', () => {
  const server = useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('content', () => {
    it('renders the header and popular tracks from the API', async () => {
      await renderApp(ARTIST_URL);

      expect(
        await screen.findByRole('header', { name: 'Laufey' }),
      ).toBeOnTheScreen();
      expect(screen.getByText('36.2M monthly listeners')).toBeOnTheScreen();
      expect(screen.getByText('Popular')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: FIRST_TRACK_ROW }),
      ).toBeOnTheScreen();
    });

    it('shows an error for an unknown artist', async () => {
      await renderApp('/search/artist/unknown');

      expect(await screen.findByText('Something went wrong')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: 'Try again' }),
      ).toBeOnTheScreen();
    });
  });

  describe('tabs', () => {
    it.each([
      {
        tab: 'Clips',
        title: 'Behind the Scenes at Studio',
        detail: '0:28',
      },
      {
        tab: 'Events',
        title: 'Event • Madison Square Garden, New York',
        detail: 'Event • Royal Albert Hall, London',
      },
      {
        tab: 'Merch',
        title: 'A Very Laufey Holiday Vinyl',
        detail: '$34.00',
      },
    ])('replaces the music section with $tab', async ({ tab, title, detail }) => {
      await renderApp(ARTIST_URL);
      const tabButton = await screen.findByRole('tab', { name: tab });

      await userEvent.press(tabButton);

      expect(await screen.findByText(title)).toBeOnTheScreen();
      expect(screen.getByText(detail)).toBeOnTheScreen();
      expect(screen.queryByText('Popular')).not.toBeOnTheScreen();
      expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    });

    it('returns to the music section', async () => {
      await renderApp(ARTIST_URL);
      await userEvent.press(await screen.findByRole('tab', { name: 'Merch' }));

      await userEvent.press(screen.getByRole('tab', { name: 'Music' }));

      expect(await screen.findByText('Popular')).toBeOnTheScreen();
    });
  });

  describe('playback', () => {
    it('starts the first track when none is active', async () => {
      await renderApp(ARTIST_URL);
      const playButton = await screen.findByRole('button', { name: 'Play' });

      await userEvent.press(playButton);

      expect(
        await screen.findByRole('button', { name: 'Pause' }),
      ).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: FIRST_TRACK_ROW }),
      ).toBeSelected();
      await waitFor(async () => {
        expect(await server.readPlayback()).toMatchObject({
          activeTrackId: 'track_from_the_start',
          isPlaying: true,
        });
      });
    });

    it('pauses without losing the active track', async () => {
      await renderApp(ARTIST_URL);
      await userEvent.press(await screen.findByRole('button', { name: 'Play' }));

      await userEvent.press(
        await screen.findByRole('button', { name: 'Pause' }),
      );

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      await waitFor(async () => {
        expect(await server.readPlayback()).toMatchObject({
          activeTrackId: 'track_from_the_start',
          isPlaying: false,
        });
      });
    });

    it('toggles shuffle', async () => {
      await renderApp(ARTIST_URL);
      const shuffleButton = await screen.findByRole('button', {
        name: 'Shuffle',
      });
      expect(shuffleButton).not.toBeSelected();

      await userEvent.press(shuffleButton);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Shuffle' })).toBeSelected();
      });
      await waitFor(async () => {
        const playback = await server.readPlayback();
        expect(playback.shuffleEnabled).toBe(true);
      });
    });

    it('plays and highlights the tapped track', async () => {
      await renderApp(ARTIST_URL);
      const trackRow = await screen.findByRole('button', {
        name: LOVER_GIRL_ROW,
      });

      await userEvent.press(trackRow);

      await waitFor(() => {
        expect(screen.getByText('Lover Girl')).toHaveStyle({
          color: '#1ED860',
        });
      });
      await waitFor(async () => {
        expect(await server.readPlayback()).toMatchObject({
          activeTrackId: 'track_lover_girl',
          isPlaying: true,
        });
      });
    });

    it('pauses when the active track is tapped again', async () => {
      await renderApp(ARTIST_URL);
      await userEvent.press(
        await screen.findByRole('button', { name: LOVER_GIRL_ROW }),
      );
      await screen.findByRole('button', { name: 'Pause' });

      await userEvent.press(
        screen.getByRole('button', { name: LOVER_GIRL_ROW }),
      );

      expect(
        await screen.findByRole('button', { name: 'Play' }),
      ).toBeOnTheScreen();
      await waitFor(async () => {
        const playback = await server.readPlayback();
        expect(playback.isPlaying).toBe(false);
      });
    });
  });

  describe('native sheets', () => {
    it('previews the clip', async () => {
      const showAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await renderApp(ARTIST_URL);
      const previewButton = await screen.findByRole('button', {
        name: 'Preview clip',
      });

      await userEvent.press(previewButton);

      expect(showAlert.mock.lastCall?.[0]).toBe('Behind the Scenes at Studio');
    });

    it('saves a track from its menu', async () => {
      const actionSheet = spyOnActionSheet();
      await renderApp(ARTIST_URL);
      const menuButton = await screen.findByRole('button', {
        name: 'More options for Winter Wonderland',
      });
      await userEvent.press(menuButton);
      expect(actionSheet.readOptions()).toEqual(['Save to Library', 'Cancel']);

      await actionSheet.choose('Save to Library');

      await waitFor(async () => {
        const artist = await server.readArtist();
        const savedTrackIds = artist.popularTracks
          .filter((track) => track.isSaved)
          .map((track) => track.id);
        expect(savedTrackIds).toEqual(['track_winter_wonderland']);
      });
    });

    it('follows the artist from the header menu', async () => {
      const actionSheet = spyOnActionSheet();
      await renderApp(ARTIST_URL);
      const menuButton = await screen.findByRole('button', {
        name: 'More options for Laufey',
      });
      await userEvent.press(menuButton);

      await actionSheet.choose('Follow');

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
    });
  });
});
