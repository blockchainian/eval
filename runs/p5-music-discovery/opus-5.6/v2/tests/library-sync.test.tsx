import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { setUpMockApiServer } from './support/mock-api-server';
import { chooseFromActionSheet, spyOnAlert } from './support/native-dialogs';
import { pressButton, renderApp } from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';
const TOP_ARTIST_ROW = 'Laufey, verified, Artist';

const mockApi = setUpMockApiServer();

afterEach(() => {
  jest.restoreAllMocks();
});

async function openArtistFromResults() {
  await pressButton(TOP_ARTIST_ROW);
  await screen.findByText('36.2M monthly listeners');
}

async function returnToResults() {
  await pressButton('Go back');
  await screen.findByRole('button', { name: TOP_ARTIST_ROW });
}

async function openEventsTab() {
  const eventsTab = await screen.findByRole('tab', { name: 'Events' });
  await fireEvent.press(eventsTab);
}

async function expectServerFollowing(expected: boolean) {
  await waitFor(async () => {
    const { isFollowing } = await mockApi.readArtist();
    expect(isFollowing).toBe(expected);
  });
}

async function expectServerSavedIds(expectedIds: string[]) {
  await waitFor(async () => {
    const { popularTracks, events } = await mockApi.readArtist();
    const savedIds = [...popularTracks, ...events]
      .filter(({ isSaved }) => isSaved)
      .map(({ id }) => id);
    expect(savedIds).toEqual(expectedIds);
  });
}

describe('Library sync between search results and the artist profile', () => {
  describe('follow', () => {
    it('carries a follow from the results to the profile', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('Follow Laufey');
      await expectServerFollowing(true);
      await openArtistFromResults();

      expect(
        screen.getByRole('button', { name: 'Following Laufey' }),
      ).toBeSelected();
    });

    it('carries a follow from the profile back to the results', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await openArtistFromResults();

      await pressButton('Follow Laufey');
      await expectServerFollowing(true);
      await returnToResults();

      expect(
        screen.getByRole('button', { name: 'Following Laufey' }),
      ).toBeSelected();
    });

    it('unfollows from the profile menu', async () => {
      await renderApp('/search/artist/laufey');
      await pressButton('Follow Laufey');
      await expectServerFollowing(true);
      chooseFromActionSheet('Unfollow');

      await pressButton('More options for Laufey');

      await expectServerFollowing(false);
      expect(
        screen.getByRole('button', { name: 'Follow Laufey' }),
      ).not.toBeSelected();
    });

    it('restores the button when the API is unavailable', async () => {
      const alertSpy = spyOnAlert();
      await renderApp(LAUFEY_RESULTS_URL);
      await screen.findByRole('button', { name: 'Follow Laufey' });
      await mockApi.disconnectApp();

      await pressButton('Follow Laufey');

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledTimes(1);
      });
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).not.toBeSelected();
    });
  });

  describe('saved items', () => {
    it('carries a saved event from the results to the profile', async () => {
      await renderApp(LAUFEY_RESULTS_URL);

      await pressButton('Save Laufey on Dec 12 to library');
      await expectServerSavedIds(['event_laufey_msg_dec12']);
      await openArtistFromResults();
      await openEventsTab();

      expect(
        await screen.findByRole('button', {
          name: 'Remove Laufey on Dec 12 from library',
        }),
      ).toBeSelected();
      expect(
        screen.getByRole('button', { name: 'Save Laufey on Dec 18 to library' }),
      ).not.toBeSelected();
    });

    it('carries a saved event from the profile back to the results', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await openArtistFromResults();
      await openEventsTab();

      await pressButton('Save Laufey on Dec 12 to library');
      await expectServerSavedIds(['event_laufey_msg_dec12']);
      await returnToResults();

      expect(
        screen.getByRole('button', {
          name: 'Remove Laufey on Dec 12 from library',
        }),
      ).toBeSelected();
    });

    it('carries a track saved from its profile menu back to the results', async () => {
      chooseFromActionSheet('Save to Library');
      await renderApp(LAUFEY_RESULTS_URL);
      await openArtistFromResults();

      await pressButton('More options for From The Start');
      await expectServerSavedIds(['track_from_the_start']);
      await returnToResults();

      expect(
        screen.getByRole('button', {
          name: 'Remove From The Start from library',
        }),
      ).toBeSelected();
    });

    it('removes a saved song from its results menu', async () => {
      await renderApp(LAUFEY_RESULTS_URL);
      await pressButton('Save Lover Girl to library');
      await expectServerSavedIds(['track_lover_girl']);
      chooseFromActionSheet('Remove from Library');

      await pressButton('More options for Lover Girl');

      await expectServerSavedIds([]);
      expect(
        screen.getByRole('button', { name: 'Save Lover Girl to library' }),
      ).not.toBeSelected();
    });
  });
});
