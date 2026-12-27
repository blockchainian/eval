import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { chooseActionSheetOption } from './support/action-sheet';
import { setupMockApiServer } from './support/mock-api-server';
import { renderRouterApp } from './support/render-router-app';
import type { ArtistProfileResponse, SearchResponse } from '@/types/music';

const mockApi = setupMockApiServer();

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Follow and Save persistence', () => {
  it('carries a follow and a save from Search Results to the artist profile', async () => {
    const user = userEvent.setup();
    await renderRouterApp('/search/results?q=laufey');

    // Change both on Search Results.
    await user.press(await screen.findByLabelText('Follow Laufey'));
    await screen.findByLabelText('Unfollow Laufey');
    await user.press(screen.getByLabelText('Save Laufey to Library'));
    await screen.findByLabelText('Remove Laufey from Library');

    // Read both on the artist profile.
    await user.press(screen.getByLabelText('Open Laufey artist profile'));
    await user.press(await screen.findByRole('tab', { name: 'Events' }));
    expect(await screen.findByText('Event • Royal Albert Hall, London')).toBeOnTheScreen();
    expect(screen.getByLabelText('Unfollow Laufey')).toBeOnTheScreen();
    expect(screen.getByLabelText('Remove Laufey from Library')).toBeOnTheScreen();

    await waitFor(async () => {
      const artist = await mockApi.fetchJson<ArtistProfileResponse>('/api/artists/laufey');
      expect(artist.isFollowing).toBe(true);
      expect(artist.events[0].isSaved).toBe(true);
    });
  });

  it('carries a follow and a track save from the artist profile back to Search Results', async () => {
    const user = userEvent.setup();
    await renderRouterApp('/search/results?q=laufey');
    await user.press(await screen.findByLabelText('Open Laufey artist profile'));

    // Change both on the artist profile.
    await user.press(await screen.findByLabelText('Follow Laufey'));
    chooseActionSheetOption('Save to Library');
    await user.press(screen.getByLabelText('More options for Lover Girl'));

    // Read both on Search Results.
    await user.press(screen.getByLabelText('Go back'));
    expect(await screen.findByLabelText('Remove Lover Girl from Library')).toBeOnTheScreen();
    expect(screen.getByLabelText('Unfollow Laufey')).toBeOnTheScreen();

    await waitFor(async () => {
      const search = await mockApi.fetchJson<SearchResponse>('/api/search?q=laufey');
      const savedIds = search.results.filter((item) => item.isSaved).map((item) => item.id);
      expect(savedIds).toEqual(['track_lover_girl']);
      expect(search.topArtist?.isFollowing).toBe(true);
    });
  });

  it('removes a saved song and opens its artist from the song menu', async () => {
    const user = userEvent.setup();
    await renderRouterApp('/search/results?q=laufey');
    await user.press(await screen.findByLabelText('Save From The Start to Library'));
    await screen.findByLabelText('Remove From The Start from Library');

    chooseActionSheetOption('Remove from Library');
    await user.press(screen.getByLabelText('More options for From The Start'));
    expect(await screen.findByLabelText('Save From The Start to Library')).toBeOnTheScreen();

    chooseActionSheetOption('Go to Artist');
    await user.press(screen.getByLabelText('More options for From The Start'));
    expect(await screen.findByText('36.2M monthly listeners')).toBeOnTheScreen();
  });
});
