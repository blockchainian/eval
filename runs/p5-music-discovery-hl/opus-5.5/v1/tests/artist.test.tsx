import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fetchArtistProfile, fetchPlaybackState } from '@/lib/api/client';
import { renderApp } from './support/app';
import { useTestServer } from './support/server';

describe('Laufey', () => {
  useTestServer();

  describe('Library changes across the search stack', () => {
    it('follows and saves in results, then undoes both from the profile', async () => {
      const eventId = 'event_laufey_msg_dec12';
      const saveId = `save-${eventId}`;

      async function expectLibraryState(enabled: boolean) {
        await waitFor(async () => {
          const profile = await fetchArtistProfile('laufey');
          expect(profile.isFollowing).toBe(enabled);
          expect(profile.events.find(event => event.id === eventId)?.isSaved).toBe(enabled);
          expect(screen.getByTestId('follow-button')).toHaveTextContent(
            enabled ? 'Following' : 'Follow',
          );
          expect(screen.getByTestId(saveId)).toHaveProp(
            'accessibilityState',
            expect.objectContaining({ checked: enabled }),
          );
        });
      }

      await renderApp('/search/results?q=laufey');
      await screen.findByTestId('top-artist-row');
      await expectLibraryState(false);
      await fireEvent.press(screen.getByTestId('follow-button'));
      await fireEvent.press(screen.getByTestId(saveId));
      await expectLibraryState(true);

      await fireEvent.press(screen.getByTestId('top-artist-row'));
      await fireEvent.press(await screen.findByTestId('artist-tab-Events'));
      await expectLibraryState(true);
      await fireEvent.press(screen.getByTestId(saveId));
      await fireEvent.press(screen.getByTestId('follow-button'));
      await expectLibraryState(false);

      await fireEvent.press(screen.getByTestId('back-button'));
      await screen.findByTestId('top-artist-row');
      await expectLibraryState(false);
    });
  });

  describe('Profile tabs', () => {
    it('replaces popular tracks with clips, events and merch, then restores music', async () => {
      const artist = await fetchArtistProfile('laufey');
      await renderApp('/search/artist/laufey');
      expect(await screen.findByTestId('artist-tab-Music')).toBeSelected();
      expect(screen.getByText('Popular')).toBeTruthy();

      await fireEvent.press(screen.getByTestId('artist-tab-Clips'));
      expect(screen.getByTestId('artist-tab-Clips')).toBeSelected();
      expect(screen.queryByText('Popular')).toBeNull();
      for (const clip of artist.clips) {
        const row = screen.getByTestId(`clip-${clip.id}`);
        expect(row).toHaveTextContent(clip.title, { exact: false });
        expect(row).toHaveTextContent(clip.durationLabel, { exact: false });
      }

      await fireEvent.press(screen.getByTestId('artist-tab-Events'));
      expect(screen.getByTestId('artist-tab-Events')).toBeSelected();
      expect(screen.queryByTestId(/^clip-clip_/)).toBeNull();
      for (const event of artist.events) {
        expect(screen.getByText(event.subtitle)).toBeTruthy();
        expect(screen.getByTestId(`save-${event.id}`)).toHaveProp(
          'accessibilityState',
          expect.objectContaining({ checked: event.isSaved }),
        );
      }

      await fireEvent.press(screen.getByTestId('artist-tab-Merch'));
      expect(screen.getByTestId('artist-tab-Merch')).toBeSelected();
      expect(screen.queryByTestId(/^save-event_/)).toBeNull();
      for (const item of artist.merch) {
        const row = screen.getByTestId(`merch-${item.id}`);
        expect(row).toHaveTextContent(item.title, { exact: false });
        expect(row).toHaveTextContent(item.priceDisplay, { exact: false });
      }

      await fireEvent.press(screen.getByTestId('artist-tab-Music'));
      expect(screen.queryByTestId(/^merch-/)).toBeNull();
      expect(screen.getByText(artist.popularTracks[0].title)).toBeTruthy();
    });
  });

  describe('Playback', () => {
    it('starts at rank one, pauses, toggles shuffle and selects or pauses a track', async () => {
      const first = 'track_from_the_start';
      const second = 'track_winter_wonderland';

      async function expectPlayback(
        activeTrackId: string | null,
        isPlaying: boolean,
        shuffleEnabled: boolean,
      ) {
        await waitFor(async () => {
          expect(await fetchPlaybackState()).toEqual({
            activeTrackId,
            isPlaying,
            shuffleEnabled,
          });
          expect(screen.getByTestId('play-button')).toHaveAccessibleName(
            isPlaying ? 'Pause Laufey' : 'Play Laufey',
          );
          expect(screen.getByTestId('shuffle-button')).toHaveProp(
            'accessibilityState',
            expect.objectContaining({ selected: shuffleEnabled }),
          );
          for (const id of [first, second]) {
            const title = screen.getByTestId(`track-title-${id}`);
            if (id === activeTrackId) {
              expect(title).toHaveStyle({ color: '#1ED860' });
            } else {
              expect(title).not.toHaveStyle({ color: '#1ED860' });
            }
          }
        });
      }

      await renderApp('/search/artist/laufey');
      await screen.findByTestId('play-button');
      await expectPlayback(null, false, false);
      await fireEvent.press(screen.getByTestId('play-button'));
      await expectPlayback(first, true, false);
      await fireEvent.press(screen.getByTestId('play-button'));
      await expectPlayback(first, false, false);

      await fireEvent.press(screen.getByTestId('shuffle-button'));
      await expectPlayback(first, false, true);
      await fireEvent.press(screen.getByTestId('shuffle-button'));
      await expectPlayback(first, false, false);

      await fireEvent.press(screen.getByTestId(`track-${second}`));
      await expectPlayback(second, true, false);
      await fireEvent.press(screen.getByTestId(`track-${second}`));
      await expectPlayback(second, false, false);
    });
  });
});
