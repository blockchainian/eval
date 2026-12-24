import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { setUpMockApi } from './support/mock-api';
import { watchActionMenus } from './support/native-ui';
import { findOnTopScreen, getOnTopScreen, getTextIn, renderApp } from './support/render-app';

const TRACK_ID = 'track_from_the_start';
const EVENT_ID = 'event_laufey_msg_dec12';

async function openResults() {
  await renderApp('/search/results?q=laufey');
  await screen.findByTestId('top-artist-laufey');
}

async function openArtistFromResults() {
  await fireEvent.press(screen.getByTestId('top-artist-laufey'));
  await screen.findByTestId('play');
}

async function goBackToResults() {
  await fireEvent.press(screen.getByTestId('artist-back'));
  await waitFor(() => expect(screen).toHavePathname('/search/results'));
  await waitFor(() => expect(screen.queryByTestId('artist-back')).toBeNull());
}

describe('Search Results and Artist Profile share state', () => {
  const mockApi = setUpMockApi();

  describe('changes made on Search Results', () => {
    it('shows a followed artist as followed on the profile', async () => {
      await openResults();
      await fireEvent.press(screen.getByTestId('follow-laufey'));
      await waitFor(async () => expect((await mockApi.readArtist()).isFollowing).toBe(true));

      await openArtistFromResults();

      expect(getTextIn('follow-laufey', 'Following')).toBeOnTheScreen();
    });

    it('shows a saved event as saved on the Events tab', async () => {
      await openResults();
      await fireEvent.press(screen.getByTestId(`save-${EVENT_ID}`));
      await waitFor(async () =>
        expect((await mockApi.readSearch('laufey')).upcomingEvent?.isSaved).toBe(true),
      );

      await openArtistFromResults();
      await fireEvent.press(screen.getByTestId('artist-tab-Events'));

      expect(await findOnTopScreen(`save-${EVENT_ID}`)).toBeSelected();
    });

    it('offers to remove a saved song from its profile menu', async () => {
      const actionMenus = watchActionMenus();
      await openResults();
      await fireEvent.press(screen.getByTestId(`save-${TRACK_ID}`));
      await waitFor(() => expect(screen.getByTestId(`save-${TRACK_ID}`)).toBeSelected());

      await openArtistFromResults();
      await fireEvent.press(screen.getByTestId(`track-overflow-${TRACK_ID}`));

      expect(actionMenus.readOptions()).toEqual(['Remove from Library', 'Cancel']);
    });
  });

  describe('changes made on Artist Profile', () => {
    it('shows a followed artist as followed in the results', async () => {
      await openResults();
      await openArtistFromResults();
      await fireEvent.press(getOnTopScreen('follow-laufey'));
      await waitFor(async () => expect((await mockApi.readArtist()).isFollowing).toBe(true));

      await goBackToResults();

      expect(getTextIn('follow-laufey', 'Following')).toBeOnTheScreen();
    });

    it('shows a song saved from its menu as saved in the results', async () => {
      const actionMenus = watchActionMenus();
      await openResults();
      await openArtistFromResults();
      await fireEvent.press(screen.getByTestId(`track-overflow-${TRACK_ID}`));
      await actionMenus.choose('Save to Library');

      await goBackToResults();

      await waitFor(() => expect(screen.getByTestId(`save-${TRACK_ID}`)).toBeSelected());
      const { popularTracks } = await mockApi.readArtist();
      expect(popularTracks.find((track) => track.id === TRACK_ID)?.isSaved).toBe(true);
    });
  });

  describe('result menu', () => {
    it('saves the song, then offers to remove it', async () => {
      const actionMenus = watchActionMenus();
      await openResults();
      await fireEvent.press(screen.getByTestId(`result-overflow-${TRACK_ID}`));
      expect(actionMenus.readOptions()).toEqual(['Save to Library', 'Go to Artist', 'Cancel']);

      await actionMenus.choose('Save to Library');
      await waitFor(() => expect(screen.getByTestId(`save-${TRACK_ID}`)).toBeSelected());
      await fireEvent.press(screen.getByTestId(`result-overflow-${TRACK_ID}`));

      expect(actionMenus.readOptions()).toContain('Remove from Library');
    });

    it('opens the artist of the song', async () => {
      const actionMenus = watchActionMenus();
      await openResults();
      await fireEvent.press(screen.getByTestId(`result-overflow-${TRACK_ID}`));

      await actionMenus.choose('Go to Artist');

      expect(await screen.findByTestId('play')).toBeOnTheScreen();
      expect(screen).toHavePathname('/search/artist/laufey');
    });
  });
});
