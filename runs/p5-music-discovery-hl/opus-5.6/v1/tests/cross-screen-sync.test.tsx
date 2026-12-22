import { screen, userEvent, waitFor } from '@testing-library/react-native';
import type { SearchResponse } from '@/types/music';
import { MockApiServer } from './support/mock-api-server';
import {
  chooseMenuAction,
  findArtistProfile,
  findResultsList,
  renderApp,
} from './support/render-app';

const TRACK_ID = 'track_from_the_start';

describe('Search Results and Artist Profile sync', () => {
  const mockApi = new MockApiServer();

  beforeAll(() => mockApi.start());
  beforeEach(() => mockApi.reset());
  afterAll(() => mockApi.stop());

  it('shares Follow in both directions', async () => {
    const user = userEvent.setup();
    const app = await renderApp('/search/results?q=laufey');
    const resultsList = await findResultsList();

    // Follow on Search Results shows up on the profile.
    await user.press(resultsList.getByTestId('follow-button'));
    await user.press(resultsList.getByTestId('top-artist-row'));
    const profile = await findArtistProfile();
    expect(await profile.findByText('Following')).toBeTruthy();

    // Unfollow on the profile shows up on Search Results.
    await user.press(profile.getByTestId('follow-button'));
    await user.press(screen.getByTestId('back-button'));
    await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
    const restoredResultsList = await findResultsList();
    expect(await restoredResultsList.findByText('Follow')).toBeTruthy();

    await waitFor(async () => {
      const search = await mockApi.readJson<SearchResponse>(
        '/api/search?q=laufey',
      );
      expect(search.topArtist?.isFollowing).toBe(false);
    });
  });

  it('shares saved songs in both directions', async () => {
    const user = userEvent.setup();
    const app = await renderApp('/search/results?q=laufey');
    const resultsList = await findResultsList();

    // A song saved on Search Results can be removed on the profile.
    await user.press(resultsList.getByTestId(`save-button-${TRACK_ID}`));
    await user.press(resultsList.getByTestId('top-artist-row'));
    const profile = await findArtistProfile();
    await chooseMenuAction(
      () =>
        user.press(profile.getByTestId(`track-overflow-button-${TRACK_ID}`)),
      'Remove from Library',
    );

    // The removal shows up on Search Results.
    await user.press(screen.getByTestId('back-button'));
    await waitFor(() => expect(app.getPathname()).toBe('/search/results'));
    const restoredResultsList = await findResultsList();
    await waitFor(() =>
      expect(
        restoredResultsList.getByTestId(`save-button-${TRACK_ID}`),
      ).not.toBeSelected(),
    );
  });

  it('shares a saved event with the Events tab', async () => {
    const user = userEvent.setup();
    const search = await mockApi.readJson<SearchResponse>(
      '/api/search?q=laufey',
    );
    const saveButtonTestId = `save-button-${search.upcomingEvent!.id}`;
    await renderApp('/search/results?q=laufey');
    const resultsList = await findResultsList();

    await user.press(resultsList.getByTestId(saveButtonTestId));
    await user.press(resultsList.getByTestId('top-artist-row'));
    const profile = await findArtistProfile();
    await user.press(profile.getByRole('tab', { name: 'Events' }));

    expect(profile.getByTestId(saveButtonTestId)).toBeSelected();
  });
});
