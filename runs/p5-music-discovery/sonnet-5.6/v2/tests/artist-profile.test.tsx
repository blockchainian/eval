import { ActionSheetIOS, Alert } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from './support/render-app';
import { startMockApi, type MockApi } from './support/mock-api';

// The first render on a cold Jest cache transforms the whole route tree.
jest.setTimeout(20000);

describe('artist profile', () => {
  let api: MockApi;

  beforeAll(async () => {
    api = await startMockApi();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await api.stop();
  });

  async function openProfile() {
    const app = await renderApp('/search/artist/laufey');
    await screen.findByText('36.2M monthly listeners');
    return app;
  }

  async function fetchFromApi(path: string) {
    const response = await fetch(`${api.baseUrl}${path}`);
    return response.json();
  }

  async function expectPlayback(expected: Record<string, unknown>) {
    await waitFor(async () => {
      const playback = await fetchFromApi('/api/playback/state');
      expect(playback).toMatchObject(expected);
    });
  }

  /** Records native action sheets so a test can read and select their options. */
  function watchActionSheets() {
    return jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => {});
  }

  function selectOption(sheet: ReturnType<typeof watchActionSheets>, label: string) {
    const [sheetOptions, onSelect] = sheet.mock.lastCall!;
    expect(sheetOptions.options).toContain(label);
    onSelect(sheetOptions.options.indexOf(label));
  }

  describe('data and states', () => {
    it('renders the artist and popular tracks from the API', async () => {
      await openProfile();

      expect(screen.getByRole('header', { name: 'Laufey' })).toBeTruthy();
      expect(screen.getByText('Popular')).toBeTruthy();
      expect(screen.getByText('937,554,546')).toBeTruthy();
      expect(screen.getByText('Video • 126,318,780')).toBeTruthy();
      expect(screen.getByText('Santa Baby')).toBeTruthy();
    });

    it('shows an error with retry for an unknown artist', async () => {
      await renderApp('/search/artist/nobody');

      const errorMessage = await screen.findByText(
        'Unable to load artist profile.',
        {},
        { timeout: 5000 },
      );

      expect(errorMessage).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    });
  });

  describe('tabs', () => {
    it('switches between clips, merch and music content', async () => {
      await openProfile();

      await fireEvent.press(screen.getByRole('tab', { name: 'Clips' }));
      expect(screen.getByText('Behind the Scenes at Studio')).toBeTruthy();
      expect(screen.queryByText('Popular')).toBeNull();

      await fireEvent.press(screen.getByRole('tab', { name: 'Merch' }));
      expect(screen.getByText('A Very Laufey Holiday Vinyl')).toBeTruthy();

      await fireEvent.press(screen.getByRole('tab', { name: 'Music' }));
      expect(screen.getByText('Popular')).toBeTruthy();
    });

    it('saves an event and reflects the saved state', async () => {
      await openProfile();
      await fireEvent.press(screen.getByRole('tab', { name: 'Events' }));

      await fireEvent.press(screen.getByRole('button', { name: 'Save Laufey on Dec 12 to Library' }));

      const removeButton = await screen.findByRole('button', {
        name: 'Remove Laufey on Dec 12 from Library',
      });
      expect(removeButton).toBeTruthy();
      const artist = await fetchFromApi('/api/artists/laufey');
      expect(artist.events[0].isSaved).toBe(true);
    });
  });

  describe('playback', () => {
    it('plays the first track and then pauses', async () => {
      await openProfile();

      await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: true });

      await fireEvent.press(await screen.findByRole('button', { name: 'Pause' }));
      await expectPlayback({ activeTrackId: 'track_from_the_start', isPlaying: false });
    });

    it('toggles shuffle', async () => {
      await openProfile();

      await fireEvent.press(screen.getByRole('switch', { name: 'Shuffle' }));

      await expectPlayback({ shuffleEnabled: true });
      expect(await screen.findByRole('switch', { name: 'Shuffle', checked: true })).toBeTruthy();
    });

    it('selects a track and toggles it off on a second press', async () => {
      await openProfile();
      const trackName = /Lover Girl, Video/;

      await fireEvent.press(screen.getByRole('button', { name: trackName }));
      await expectPlayback({ activeTrackId: 'track_lover_girl', isPlaying: true });
      const playingRow = await screen.findByRole('button', { name: trackName, selected: true });

      await fireEvent.press(playingRow);
      await expectPlayback({ activeTrackId: 'track_lover_girl', isPlaying: false });
    });
  });

  describe('actions and menus', () => {
    it('follows the artist', async () => {
      await openProfile();

      await fireEvent.press(screen.getByRole('button', { name: 'Follow Laufey' }));

      expect(await screen.findByRole('button', { name: 'Following Laufey' })).toBeTruthy();
      const artist = await fetchFromApi('/api/artists/laufey');
      expect(artist.isFollowing).toBe(true);
    });

    it('unfollows from the header menu', async () => {
      const sheet = watchActionSheets();
      await openProfile();
      await fireEvent.press(screen.getByRole('button', { name: 'Follow Laufey' }));
      await screen.findByRole('button', { name: 'Following Laufey' });

      await fireEvent.press(screen.getByRole('button', { name: 'More options for Laufey' }));
      selectOption(sheet, 'Unfollow');

      expect(await screen.findByRole('button', { name: 'Follow Laufey' })).toBeTruthy();
    });

    it('saves a track from its row menu', async () => {
      const sheet = watchActionSheets();
      await openProfile();
      const menuButton = screen.getByRole('button', { name: 'More options for From The Start' });

      await fireEvent.press(menuButton);
      selectOption(sheet, 'Save to Library');

      await waitFor(async () => {
        const artist = await fetchFromApi('/api/artists/laufey');
        expect(artist.popularTracks[0].isSaved).toBe(true);
      });
      await waitFor(async () => {
        await fireEvent.press(menuButton);
        expect(sheet.mock.lastCall![0].options).toContain('Remove from Library');
      });
    });

    it('opens the clip preview', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      await openProfile();

      await fireEvent.press(screen.getByRole('button', { name: 'Preview Laufey clip' }));

      expect(alert).toHaveBeenCalledWith('Clip preview', 'Behind the Scenes at Studio • 0:28');
    });
  });

  describe('back', () => {
    it('goes to search when the profile was deep linked', async () => {
      const app = await openProfile();

      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

      await waitFor(() => expect(app.getPathname()).toBe('/search'));
    });
  });
});
