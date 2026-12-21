import { fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import type { ArtistProfileResponse } from '@/types/music';
import { startMockApi, type MockApi } from './support/mock-api';
import { expectChecked, interceptActionSheet, renderSearchApp, settleSearchApp, type SearchApp } from './support/render-search-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';
const EVENT_ID = 'event_laufey_msg_dec12';

function resultsList() {
  return within(screen.getByTestId('search-results-list'));
}

function artistList() {
  return within(screen.getByTestId('artist-profile-list'));
}

describe('Cross-screen persistence', () => {
  let api: MockApi;

  async function expectServerArtist(check: (artist: ArtistProfileResponse) => void): Promise<void> {
    await api.expectEventually<ArtistProfileResponse>('/api/artists/laufey', check);
  }

  async function openArtistFromResults(app: SearchApp): Promise<void> {
    await fireEvent.press(screen.getByTestId('top-artist-row'));
    await waitFor(() => expect(app.getPathname()).toBe('/search/artist/laufey'));
    await screen.findByTestId('artist-profile-list');
  }

  async function goBackToResults(app: SearchApp): Promise<void> {
    await fireEvent.press(screen.getByTestId('artist-back'));
    await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
  }

  beforeAll(async () => {
    api = await startMockApi();
  });

  afterAll(async () => {
    await api.stop();
  });

  beforeEach(async () => {
    await api.reset();
  });

  afterEach(async () => {
    await settleSearchApp();
    jest.restoreAllMocks();
  });

  describe('Follow', () => {
    it('follows on Screen 2, shows Following on Screen 3, and unfollowing there syncs back', async () => {
      const app = await renderSearchApp(LAUFEY_RESULTS_URL);

      const topFollow = await screen.findByTestId('top-artist-follow');
      expect(topFollow).toHaveAccessibleName('Follow Laufey');
      expect(topFollow).not.toBeSelected();

      await fireEvent.press(topFollow);
      await waitFor(() => expect(screen.getByTestId('top-artist-follow')).toHaveTextContent('Following'));
      expect(screen.getByTestId('top-artist-follow')).toHaveAccessibleName('Unfollow Laufey');
      expect(screen.getByTestId('top-artist-follow')).toBeSelected();
      await expectServerArtist((artist) => expect(artist.isFollowing).toBe(true));

      await openArtistFromResults(app);
      const artistFollow = await screen.findByTestId('artist-follow');
      expect(artistFollow).toHaveTextContent('Following');
      expect(artistFollow).toBeSelected();

      await fireEvent.press(artistFollow);
      await waitFor(() => expect(screen.getByTestId('artist-follow')).toHaveTextContent(/^Follow$/));
      expect(screen.getByTestId('artist-follow')).not.toBeSelected();
      await expectServerArtist((artist) => expect(artist.isFollowing).toBe(false));

      await goBackToResults(app);
      await waitFor(() => expect(screen.getByTestId('top-artist-follow')).toHaveTextContent(/^Follow$/));
      expect(screen.getByTestId('top-artist-follow')).not.toBeSelected();
    });

    it('toggles follow from the artist overflow menu', async () => {
      const sheet = interceptActionSheet();
      await renderSearchApp('/search/artist/laufey');

      await fireEvent.press(await screen.findByTestId('artist-more'));
      expect(sheet.lastCall().title).toBe('Laufey');
      expect(sheet.lastCall().labels).toEqual(['Follow', 'Cancel']);

      await sheet.lastCall().select('Follow');
      await waitFor(() => expect(screen.getByTestId('artist-follow')).toHaveTextContent('Following'));
      await expectServerArtist((artist) => expect(artist.isFollowing).toBe(true));

      await fireEvent.press(screen.getByTestId('artist-more'));
      expect(sheet.lastCall().labels).toEqual(['Unfollow', 'Cancel']);
    });
  });

  describe('Save', () => {
    it('saves a song with the ⊕ toggle on Screen 2 and removes it from the track menu on Screen 3', async () => {
      const sheet = interceptActionSheet();
      const app = await renderSearchApp(LAUFEY_RESULTS_URL);
      await screen.findByTestId('top-artist-row');

      const save = resultsList().getByTestId('save-track_from_the_start');
      expect(save).toHaveAccessibleName('Save From The Start to Library');
      expectChecked(save, false);

      await fireEvent.press(save);
      await waitFor(() => expectChecked(resultsList().getByTestId('save-track_from_the_start'), true));
      expect(resultsList().getByTestId('save-track_from_the_start')).toHaveAccessibleName(
        'Remove From The Start from Library',
      );
      await expectServerArtist((artist) => expect(artist.popularTracks[0]?.isSaved).toBe(true));

      await openArtistFromResults(app);
      await fireEvent.press(screen.getByTestId('track-more-track_from_the_start'));
      expect(sheet.lastCall().title).toBe('From The Start');
      expect(sheet.lastCall().labels).toEqual(['Remove from Library', 'Cancel']);

      await sheet.lastCall().select('Remove from Library');
      await expectServerArtist((artist) => expect(artist.popularTracks[0]?.isSaved).toBe(false));

      await goBackToResults(app);
      await waitFor(() => expectChecked(resultsList().getByTestId('save-track_from_the_start'), false));
    });

    it('saves a song from the Screen 2 overflow menu and reflects it in the Screen 3 track menu', async () => {
      const sheet = interceptActionSheet();
      const app = await renderSearchApp(LAUFEY_RESULTS_URL);
      await screen.findByTestId('top-artist-row');

      await fireEvent.press(screen.getByTestId('more-track_lover_girl'));
      expect(sheet.lastCall().labels).toEqual(['Save to Library', 'Go to Artist', 'Cancel']);
      await sheet.lastCall().select('Save to Library');
      await waitFor(() => expectChecked(resultsList().getByTestId('save-track_lover_girl'), true));
      await expectServerArtist((artist) =>
        expect(artist.popularTracks.find((track) => track.id === 'track_lover_girl')?.isSaved).toBe(true),
      );

      await fireEvent.press(screen.getByTestId('more-track_lover_girl'));
      expect(sheet.lastCall().labels).toEqual(['Remove from Library', 'Go to Artist', 'Cancel']);
      await sheet.lastCall().select('Go to Artist');
      await waitFor(() => expect(app.getPathname()).toBe('/search/artist/laufey'));

      await fireEvent.press(await screen.findByTestId('track-more-track_lover_girl'));
      expect(sheet.lastCall().labels).toEqual(['Remove from Library', 'Cancel']);
    });

    it('keeps the event ⊕ in sync between the Screen 3 Events tab and the Screen 2 event row', async () => {
      const app = await renderSearchApp(LAUFEY_RESULTS_URL);
      await screen.findByTestId('top-artist-row');
      expectChecked(resultsList().getByTestId(`save-${EVENT_ID}`), false);

      await openArtistFromResults(app);
      await fireEvent.press(screen.getByTestId('artist-tab-events'));
      const artistEventSave = artistList().getByTestId(`save-${EVENT_ID}`);
      expect(artistEventSave).toHaveAccessibleName('Save Laufey Dec 12 to Library');

      await fireEvent.press(artistEventSave);
      await waitFor(() => expectChecked(artistList().getByTestId(`save-${EVENT_ID}`), true));
      await expectServerArtist((artist) => expect(artist.events[0]?.isSaved).toBe(true));

      await goBackToResults(app);
      await waitFor(() => expectChecked(resultsList().getByTestId(`save-${EVENT_ID}`), true));

      await fireEvent.press(resultsList().getByTestId(`save-${EVENT_ID}`));
      await waitFor(() => expectChecked(resultsList().getByTestId(`save-${EVENT_ID}`), false));
      await expectServerArtist((artist) => expect(artist.events[0]?.isSaved).toBe(false));
    });
  });
});
