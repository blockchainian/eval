import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { fetchPlaybackState, updatePlaybackState } from '@/lib/api/client';
import type { PlaybackState } from '@/types/music';
import { pressButton } from './support/interactions';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { openApp } from './support/render-app';

const LAUFEY_ARTIST_URL = '/search/artist/laufey';
const ACTIVE_TRACK_COLOR = '#1ED860';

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

describe('Artist profile', () => {
  describe('content', () => {
    it('renders the profile and popular tracks from the API', async () => {
      await openApp(LAUFEY_ARTIST_URL);

      expect(
        await screen.findByText('36.2M monthly listeners'),
      ).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Laufey' })).toBeOnTheScreen();
      expect(screen.getByText('From The Start')).toBeOnTheScreen();
      expect(screen.getByText('937,554,546')).toBeOnTheScreen();
    });

    it('shows an error for an unknown artist', async () => {
      await openApp('/search/artist/unknown-artist');

      expect(
        await screen.findByText("Couldn't load this artist"),
      ).toBeOnTheScreen();
    });

    it('previews the clip in a native alert', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Preview clip');

      expect(alertSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('tabs', () => {
    it.each([
      { tab: 'Clips', tabContent: 'Behind the Scenes at Studio' },
      { tab: 'Events', tabContent: 'Event • Royal Albert Hall, London' },
      { tab: 'Merch', tabContent: 'A Very Laufey Holiday Vinyl' },
    ])('switches from Music to $tab', async ({ tab, tabContent }) => {
      await openApp(LAUFEY_ARTIST_URL);

      await selectTab(tab);

      expect(screen.getByText(tabContent)).toBeOnTheScreen();
      expect(screen.queryByText('From The Start')).not.toBeOnTheScreen();
      expect(
        screen.getByRole('tab', { name: tab, selected: true }),
      ).toBeOnTheScreen();
    });

    it('returns to the popular tracks from another tab', async () => {
      await openApp(LAUFEY_ARTIST_URL);
      await selectTab('Clips');

      await selectTab('Music');

      expect(screen.getByText('From The Start')).toBeOnTheScreen();
    });
  });

  describe('playback', () => {
    it('starts the first track from Play when none is active', async () => {
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Play');

      expect(
        await screen.findByRole('button', { name: 'Pause From The Start' }),
      ).toBeOnTheScreen();
      await expectServerPlayback({
        activeTrackId: 'track_from_the_start',
        isPlaying: true,
      });
    });

    it('pauses the active track from Pause', async () => {
      await updatePlaybackState({ trackId: 'track_lover_girl', isPlaying: true });
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Pause');

      expect(
        await screen.findByRole('button', { name: 'Play Lover Girl' }),
      ).toBeOnTheScreen();
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: false,
      });
    });

    it('turns on shuffle', async () => {
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Shuffle');

      expect(
        await screen.findByRole('button', { name: 'Shuffle', selected: true }),
      ).toBeOnTheScreen();
      await expectServerPlayback({ shuffleEnabled: true });
    });

    it('plays and highlights a tapped track', async () => {
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Play Lover Girl');

      await waitFor(() => {
        expect(screen.getByText('Lover Girl')).toHaveStyle({
          color: ACTIVE_TRACK_COLOR,
        });
      });
      expect(screen.getByText('From The Start')).not.toHaveStyle({
        color: ACTIVE_TRACK_COLOR,
      });
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: true,
      });
    });

    it('pauses the playing track when it is tapped', async () => {
      await updatePlaybackState({ trackId: 'track_lover_girl', isPlaying: true });
      await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Pause Lover Girl');

      expect(
        await screen.findByRole('button', { name: 'Play Lover Girl' }),
      ).toBeOnTheScreen();
      await expectServerPlayback({
        activeTrackId: 'track_lover_girl',
        isPlaying: false,
      });
    });
  });

  describe('back', () => {
    it('returns to the results that opened the artist', async () => {
      const app = await openApp('/search/results?q=laufey');
      await pressButton('Open Laufey artist page');

      await pressButton('Back');

      expect(
        await screen.findByRole('button', { name: 'Open Laufey artist page' }),
      ).toBeOnTheScreen();
      expect(app.getPathnameWithParams()).toBe('/search/results?q=laufey');
    });

    it('returns to Search home from a deep link', async () => {
      const app = await openApp(LAUFEY_ARTIST_URL);

      await pressButton('Back');

      expect(
        await screen.findByRole('button', { name: 'What do you want to listen to?' }),
      ).toBeOnTheScreen();
      expect(app.getPathname()).toBe('/search');
    });
  });
});

async function selectTab(tabLabel: string): Promise<void> {
  const tab = await screen.findByRole('tab', { name: tabLabel });

  await fireEvent.press(tab);
}

async function expectServerPlayback(
  expectedPlayback: Partial<PlaybackState>,
): Promise<void> {
  await waitFor(async () => {
    const serverPlayback = await fetchPlaybackState();

    expect(serverPlayback).toMatchObject(expectedPlayback);
  });
}
