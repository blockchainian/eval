import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { spyOnActionSheet } from './support/action-sheet';
import { useMockApiServer } from './support/mock-api-server';
import { renderApp } from './support/render-app';

const EVENT_NAME = 'Event • Madison Square Garden, New York';

async function openArtistFromResults(): Promise<void> {
  await userEvent.press(
    await screen.findByRole('button', { name: 'Open artist Laufey' }),
  );
  await screen.findByText('36.2M monthly listeners');
}

async function goBackToResults(): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: 'Go back' }));
  await screen.findByRole('button', { name: 'Open artist Laufey' });
}

describe('Persistence between search results and artist profile', () => {
  const server = useMockApiServer();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('follow', () => {
    it('carries a follow from results to the artist', async () => {
      await renderApp('/search/results?q=laufey');
      await userEvent.press(
        await screen.findByRole('button', { name: 'Follow Laufey' }),
      );
      await screen.findByRole('button', { name: 'Unfollow Laufey' });

      await openArtistFromResults();

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
      await waitFor(async () => {
        const artist = await server.readArtist();
        expect(artist.isFollowing).toBe(true);
      });
    });

    it('carries a follow from the artist back to results', async () => {
      await renderApp('/search/results?q=laufey');
      await openArtistFromResults();
      await userEvent.press(
        screen.getByRole('button', { name: 'Follow Laufey' }),
      );
      await screen.findByRole('button', { name: 'Unfollow Laufey' });

      await goBackToResults();

      expect(
        await screen.findByRole('button', { name: 'Unfollow Laufey' }),
      ).toBeSelected();
      await waitFor(async () => {
        const search = await server.readSearch('laufey');
        expect(search.topArtist?.isFollowing).toBe(true);
      });
    });
  });

  describe('saved items', () => {
    it('carries a saved event from results to the artist events', async () => {
      await renderApp('/search/results?q=laufey');
      await userEvent.press(
        await screen.findByRole('button', {
          name: `Save ${EVENT_NAME} to Library`,
        }),
      );
      await screen.findByRole('button', {
        name: `Remove ${EVENT_NAME} from Library`,
      });

      await openArtistFromResults();
      await userEvent.press(screen.getByRole('tab', { name: 'Events' }));

      expect(
        await screen.findByRole('button', {
          name: `Remove ${EVENT_NAME} from Library`,
        }),
      ).toBeSelected();
      await waitFor(async () => {
        const artist = await server.readArtist();
        expect(artist.events[0].isSaved).toBe(true);
      });
    });

    it('carries a saved track from the artist back to results', async () => {
      const actionSheet = spyOnActionSheet();
      await renderApp('/search/results?q=laufey');
      await openArtistFromResults();
      await userEvent.press(
        screen.getByRole('button', { name: 'More options for Lover Girl' }),
      );
      await actionSheet.choose('Save to Library');

      await goBackToResults();

      expect(
        await screen.findByRole('button', {
          name: 'Remove Lover Girl from Library',
        }),
      ).toBeSelected();
      await waitFor(async () => {
        const search = await server.readSearch('laufey');
        const savedResultIds = search.results
          .filter((result) => result.isSaved)
          .map((result) => result.id);
        expect(savedResultIds).toEqual(['track_lover_girl']);
      });
    });
  });
});
