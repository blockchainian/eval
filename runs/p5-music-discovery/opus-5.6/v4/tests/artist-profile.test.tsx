import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { setupMockApiServer } from './support/mock-api-server';
import { renderRouterApp } from './support/render-router-app';
import type { PlaybackState } from '@/types/music';

const ACTIVE_TRACK_COLOR = '#1ED860';

const mockApi = setupMockApiServer();

describe('Artist Profile', () => {
  it('renders the artist header and popular tracks from the API', async () => {
    await renderRouterApp('/search/artist/laufey');

    expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
    expect(screen.getByText('Laufey')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Music' })).toBeSelected();
    expect(screen.getByText('Winter Wonderland')).toBeOnTheScreen();
    expect(screen.getByText('937,554,546')).toBeOnTheScreen();
    expect(screen.getByText('Video • 126,318,780')).toBeOnTheScreen();
  });

  it('explains that an artist could not be loaded', async () => {
    await renderRouterApp('/search/artist/unknown');

    const errorTitle = await screen.findByText(
      'Unable to load artist profile.',
      {},
      { timeout: 4000 },
    );
    expect(errorTitle).toBeOnTheScreen();
  });

  describe('content tabs', () => {
    it.each([
      { tab: 'Clips', shown: 'Behind the Scenes at Studio' },
      { tab: 'Events', shown: 'Event • Royal Albert Hall, London' },
      { tab: 'Merch', shown: '$34.00' },
    ])('replaces the popular tracks with $tab', async ({ tab, shown }) => {
      const user = userEvent.setup();
      await renderRouterApp('/search/artist/laufey');

      await user.press(await screen.findByRole('tab', { name: tab }));

      expect(await screen.findByText(shown)).toBeOnTheScreen();
      expect(screen.queryByText('Popular')).not.toBeOnTheScreen();
      expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    });

    it('returns to the popular tracks from another tab', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/artist/laufey');
      await user.press(await screen.findByRole('tab', { name: 'Merch' }));

      await user.press(screen.getByRole('tab', { name: 'Music' }));

      expect(await screen.findByText('Popular')).toBeOnTheScreen();
    });
  });

  describe('playback', () => {
    it('starts the first track and pauses it with the main button', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/artist/laufey');

      await user.press(await screen.findByLabelText('Play'));
      expect(await screen.findByLabelText('Pause')).toBeOnTheScreen();
      expect(screen.getByText('From The Start')).toHaveStyle({ color: ACTIVE_TRACK_COLOR });
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await user.press(screen.getByLabelText('Pause'));
      expect(await screen.findByLabelText('Play')).toBeOnTheScreen();
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: false });
    });

    it('switches to a pressed track and pauses it on the second press', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/artist/laufey');
      await user.press(await screen.findByLabelText('Play From The Start'));
      await screen.findByLabelText('Pause From The Start');

      await user.press(screen.getByLabelText('Play Falling Behind'));
      const activeTrackRow = await screen.findByLabelText('Pause Falling Behind');
      expect(screen.getByText('Falling Behind')).toHaveStyle({ color: ACTIVE_TRACK_COLOR });
      expect(screen.getByText('From The Start')).not.toHaveStyle({ color: ACTIVE_TRACK_COLOR });
      await expectPlayback({ activeTrackId: 'track_falling_behind', isPlaying: true });

      await user.press(activeTrackRow);
      expect(await screen.findByLabelText('Play Falling Behind')).toBeOnTheScreen();
      await expectPlayback({ activeTrackId: 'track_falling_behind', isPlaying: false });
    });

    it('toggles shuffle', async () => {
      const user = userEvent.setup();
      await renderRouterApp('/search/artist/laufey');

      await user.press(await screen.findByLabelText('Shuffle'));
      await waitFor(() => expect(screen.getByLabelText('Shuffle')).toBeSelected());
      await expectPlayback({ shuffleEnabled: true });

      await user.press(screen.getByLabelText('Shuffle'));
      await waitFor(() => expect(screen.getByLabelText('Shuffle')).not.toBeSelected());
      await expectPlayback({ shuffleEnabled: false });
    });
  });
});

async function expectPlayback(expectedPlayback: Partial<PlaybackState>): Promise<void> {
  await waitFor(async () => {
    const playback = await mockApi.fetchJson<PlaybackState>('/api/playback/state');
    expect(playback).toMatchObject(expectedPlayback);
  });
}
