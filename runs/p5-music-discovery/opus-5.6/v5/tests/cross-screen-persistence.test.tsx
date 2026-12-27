import { ActionSheetIOS } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ArtistProfileResponse } from '@/types/music';
import { startMockApiServer, type MockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

const TRACK_ID = 'track_from_the_start';

describe('Cross-screen persistence', () => {
  let mockApi: MockApiServer;

  beforeAll(async () => {
    mockApi = await startMockApiServer();
  });

  beforeEach(() => mockApi.reset());

  afterEach(() => jest.restoreAllMocks());

  afterAll(() => mockApi.stop());

  async function fetchStoredArtist(): Promise<ArtistProfileResponse> {
    const response = await fetch(`${mockApi.baseUrl}/api/artists/laufey`);
    return (await response.json()) as ArtistProfileResponse;
  }

  it('keeps a follow made in search results on the artist profile and back', async () => {
    await renderApp('/search/results?q=laufey');

    await fireEvent.press(await screen.findByLabelText('Follow Laufey'));
    await screen.findByLabelText('Following Laufey');
    await waitFor(async () => {
      const storedArtist = await fetchStoredArtist();
      expect(storedArtist.isFollowing).toBe(true);
    });

    await act(async () => router.push('/search/artist/laufey'));
    await screen.findByText('36.2M monthly listeners');
    await fireEvent.press(screen.getByLabelText('Following Laufey'));
    await screen.findByLabelText('Follow Laufey');

    await act(async () => router.back());
    expect(await screen.findByLabelText('Follow Laufey')).toBeTruthy();
  });

  it('shows a track saved in search results as saved in the artist track menu', async () => {
    const actionSheet = jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => undefined);
    await renderApp('/search/results?q=laufey');

    await fireEvent.press(
      await screen.findByTestId(`saved-item-button-${TRACK_ID}`),
    );
    await screen.findByLabelText('Remove From The Start from Library');
    await waitFor(async () => {
      const storedArtist = await fetchStoredArtist();
      expect(storedArtist.popularTracks[0].isSaved).toBe(true);
    });

    await act(async () => router.push('/search/artist/laufey'));
    await screen.findByText('937,554,546');
    await fireEvent.press(
      screen.getByLabelText('More options for From The Start'),
    );

    expect(actionSheet.mock.calls[0][0].options).toContain(
      'Remove from Library',
    );
  });

  it('removes a saved track from the search result menu', async () => {
    await fetch(`${mockApi.baseUrl}/api/library/saved/${TRACK_ID}`, {
      method: 'POST',
    });
    jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(({ options }, selectOption) =>
        selectOption(options.indexOf('Remove from Library')),
      );
    await renderApp('/search/results?q=laufey');
    await screen.findByLabelText('Remove From The Start from Library');

    await fireEvent.press(
      screen.getByLabelText('More options for From The Start'),
    );

    expect(
      await screen.findByLabelText('Save From The Start to Library'),
    ).toBeTruthy();
    await waitFor(async () => {
      const storedArtist = await fetchStoredArtist();
      expect(storedArtist.popularTracks[0].isSaved).toBe(false);
    });
  });
});
