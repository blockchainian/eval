import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { fetchArtistProfile, toggleSavedItem } from '@/lib/api/client';
import type { ArtistProfileResponse } from '@/types/music';
import { pressButton, selectActionSheetOption } from './support/interactions';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { openApp } from './support/render-app';

const LAUFEY_RESULTS_URL = '/search/results?q=laufey';
const FIRST_EVENT_TITLE = 'Laufey at Madison Square Garden, New York';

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

describe('Search results and artist profile sync', () => {
  describe('follow', () => {
    it('shows a follow from results on the artist page', async () => {
      await openApp(LAUFEY_RESULTS_URL);

      await pressButton('Follow Laufey');
      await openArtistFromResults();

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeOnTheScreen();
      await expectServerArtist({ isFollowing: true });
    });

    it('shows a follow from the artist page on results', async () => {
      await openApp(LAUFEY_RESULTS_URL);
      await openArtistFromResults();

      await pressButton('Follow Laufey');
      await returnToResults();

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeOnTheScreen();
      await expectServerArtist({ isFollowing: true });
    });

    it('restores the previous state and alerts when the follow fails', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation();
      await openApp(LAUFEY_RESULTS_URL);
      await screen.findByRole('button', { name: 'Follow Laufey' });
      await mockApi.disconnect();

      await pressButton('Follow Laufey');

      await waitFor(() => expect(alertSpy).toHaveBeenCalled());
      expect(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      ).toBeOnTheScreen();
    });
  });

  describe('saved tracks', () => {
    it('offers to remove a track saved from results in the artist track menu', async () => {
      const actionSheetSpy = selectActionSheetOption('Cancel');
      await openApp(LAUFEY_RESULTS_URL);

      await pressButton('Save From The Start to Library');
      await openArtistFromResults();
      await pressButton('More options for From The Start');

      expect(actionSheetSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.arrayContaining(['Remove from Library']),
        }),
        expect.any(Function),
      );
    });

    it('shows a track removed from the artist track menu as unsaved on results', async () => {
      selectActionSheetOption('Remove from Library');
      await toggleSavedItem('track_from_the_start', true);
      await openApp(LAUFEY_RESULTS_URL);
      await screen.findByRole('button', {
        name: 'Remove From The Start from Library',
      });
      await openArtistFromResults();

      await pressButton('More options for From The Start');
      await returnToResults();

      expect(
        await screen.findByRole('button', {
          name: 'Save From The Start to Library',
        }),
      ).toBeOnTheScreen();
      await expectServerArtist({
        popularTracks: expect.arrayContaining([
          expect.objectContaining({ id: 'track_from_the_start', isSaved: false }),
        ]),
      });
    });
  });

  it('shows an event saved from results in the artist Events tab', async () => {
    await openApp(LAUFEY_RESULTS_URL);

    await pressButton(`Save ${FIRST_EVENT_TITLE} to Library`);
    await openArtistFromResults();
    const eventsTab = await screen.findByRole('tab', { name: 'Events' });
    await fireEvent.press(eventsTab);

    expect(
      await screen.findByRole('button', {
        name: `Remove ${FIRST_EVENT_TITLE} from Library`,
      }),
    ).toBeOnTheScreen();
  });
});

async function openArtistFromResults(): Promise<void> {
  await pressButton('Open Laufey artist page');
  await screen.findByText('36.2M monthly listeners');
}

async function returnToResults(): Promise<void> {
  await pressButton('Back');
  await screen.findByLabelText('Search query');
}

async function expectServerArtist(
  expectedArtist: Partial<ArtistProfileResponse>,
): Promise<void> {
  await waitFor(async () => {
    const serverArtist = await fetchArtistProfile('laufey');

    expect(serverArtist).toMatchObject(expectedArtist);
  });
}
